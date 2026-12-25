import { serializable } from "~/server/services/transactions"
import { clerkClient } from "@clerk/nextjs/server"
import type { Prisma } from "@prisma/client"
import { TRPCError } from "@trpc/server"
import { z } from "zod"
import {
  notifyShoppingChanged,
  notifyRecipesChanged,
} from "~/server/services/shopping"
import {
  commonCategories,
  commonIngredients,
} from "~/app/_utils/group_bootstrapping"
import {
  authenticatedProcedure,
  createTRPCRouter,
  protectedProcedure,
} from "~/server/api/trpc"
import { zId } from "~/types/generalZod"
import { zJoinGroup, zUpsertGroup } from "~/types/validators"

// Claim synchronization is recoverable, and must never roll back committed membership.
async function syncMetadata(userId: string, groupId: string | null) {
  try {
    const client = await clerkClient()
    await client.users.updateUserMetadata(userId, {
      publicMetadata: { groupId },
    })
    return true
  } catch {
    console.error(
      "Household membership saved; session metadata synchronization failed.",
    )
    return false
  }
}

async function assignMembership(
  tx: Prisma.TransactionClient,
  userId: string,
  groupId: string,
) {
  const user = await tx.user.upsert({
    where: { id: userId },
    create: { id: userId },
    update: {},
  })
  if (
    await tx.groupMembership.findUnique({
      where: { userId_groupId: { userId, groupId } },
    })
  )
    throw new TRPCError({
      code: "CONFLICT",
      message: "You already belong to this household.",
    })
  await tx.groupMembership.create({
    data: {
      userId,
      groupId,
      remindersEnabled: !user.groupId && user.remindersEnabled,
    },
  })
  if (!user.groupId)
    await tx.user.update({ where: { id: userId }, data: { groupId } })
  return user.groupId ?? groupId
}

export const groupRouter = createTRPCRouter({
  setDefault: protectedProcedure.mutation(async ({ ctx }) => {
    const userId = ctx.auth.userId
    await ctx.db.user.update({
      where: { id: userId, memberships: { some: { groupId: ctx.groupId } } },
      data: { groupId: ctx.groupId },
    })
    return { metadataSynced: await syncMetadata(userId, ctx.groupId) }
  }),
  getMyGroup: protectedProcedure.query(async ({ ctx }) => {
    const { memberships, ...group } = await ctx.db.group.findUniqueOrThrow({
      where: { id: ctx.groupId },
      include: {
        memberships: { select: { user: { select: { id: true, name: true } } } },
        groupInviteCodes: { where: { expiresAt: { gt: new Date() } } },
      },
    })
    return { ...group, users: memberships.map((m) => m.user) }
  }),

  get: protectedProcedure.input(zId).query(({ ctx, input }) => {
    if (input !== ctx.groupId)
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "Household not found.",
      })
    return ctx.db.group.findUniqueOrThrow({ where: { id: ctx.groupId } })
  }),

  syncMembership: authenticatedProcedure.mutation(async ({ ctx }) => {
    const membership = await ctx.db.user.findUnique({
      where: { id: ctx.auth.userId },
      select: { groupId: true },
    })
    const groupId = membership?.groupId ?? null
    return {
      groupId,
      metadataSynced: await syncMetadata(ctx.auth.userId, groupId),
    }
  }),

  joinGroup: authenticatedProcedure
    .input(zJoinGroup)
    .mutation(async ({ ctx, input }) => {
      const { groupId, defaultId } = await serializable(ctx.db, async (tx) => {
        const invitation = await tx.groupInviteCode.findUnique({
          where: { code: input.groupCode },
        })
        if (!invitation || invitation.expiresAt <= new Date()) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "This invitation is invalid or expired.",
          })
        }
        const defaultId = await assignMembership(
          tx,
          ctx.auth.userId,
          invitation.groupId,
        )
        // A conditional delete makes single-use consumption safe under concurrent joins.
        const consumed = await tx.groupInviteCode.deleteMany({
          where: { code: input.groupCode, expiresAt: { gt: new Date() } },
        })
        if (consumed.count !== 1)
          throw new TRPCError({
            code: "CONFLICT",
            message: "This invitation has already been used or revoked.",
          })
        return { groupId: invitation.groupId, defaultId }
      })
      return {
        groupId,
        metadataSynced: await syncMetadata(ctx.auth.userId, defaultId),
      }
    }),

  leaveGroup: protectedProcedure.mutation(async ({ ctx }) => {
    const userId = ctx.auth.userId,
      groupId = ctx.groupId
    const next = await serializable(ctx.db, async (tx) => {
      const user = await tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: { groupId: true, _count: { select: { memberships: true } } },
      })
      if (user.groupId === groupId && user._count.memberships > 1)
        throw new TRPCError({
          code: "CONFLICT",
          message: "Choose another default household before leaving.",
        })
      if ((await tx.groupMembership.count({ where: { groupId } })) <= 1)
        throw new TRPCError({
          code: "CONFLICT",
          message: "The last member cannot leave this household.",
        })
      const where = {
        grantedById: userId,
        OR: [{ recipientGroupId: groupId }, { recipe: { groupId } }],
      }
      const grants = await tx.recipeShare.findMany({
        where,
        select: {
          recipientGroupId: true,
          recipe: { select: { groupId: true } },
        },
      })
      await tx.recipeShare.deleteMany({ where })
      await tx.groupMembership.delete({
        where: { userId_groupId: { userId, groupId } },
      })
      if (user.groupId === groupId)
        await tx.user.update({
          where: { id: userId, groupId },
          data: { groupId: null },
        })
      return {
        id: user.groupId === groupId ? null : user.groupId,
        affected: [
          groupId,
          ...grants.flatMap((g) => [g.recipientGroupId, g.recipe.groupId]),
        ],
      }
    })
    await notifyShoppingChanged(groupId)
    await notifyRecipesChanged(next.affected)
    return {
      groupId: next.id,
      metadataSynced: await syncMetadata(userId, next.id),
    }
  }),

  upsertGroup: authenticatedProcedure
    .input(zUpsertGroup)
    .mutation(async ({ ctx, input }) => {
      const membership = await ctx.db.user.findUnique({
        where: { id: ctx.auth.userId },
        select: { groupId: true },
      })
      if (input.id) {
        if (
          (ctx.headers.get("x-household") ?? membership?.groupId) !== input.id
        )
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Household not found.",
          })
        const group = await ctx.db.group.update({
          where: {
            id: input.id,
            memberships: { some: { userId: ctx.auth.userId } },
          },
          data: {
            name: input.name,
            description: input.description ?? "",
            timeZone: input.timeZone,
          },
        })
        await notifyShoppingChanged(group.id)
        return {
          ...group,
          metadataSynced: await syncMetadata(
            ctx.auth.userId,
            membership?.groupId ?? null,
          ),
        }
      }
      const { group, defaultId } = await serializable(ctx.db, async (tx) => {
        const created = await tx.group.create({
          data: {
            name: input.name,
            description: input.description ?? "",
            timeZone: input.timeZone,
          },
        })
        const defaultId = await assignMembership(
          tx,
          ctx.auth.userId,
          created.id,
        )
        await tx.category.createMany({
          data: commonCategories(created.id, input.starterLocale),
        })
        const categories = await tx.category.findMany({
          where: { groupId: created.id },
          select: { id: true, name: true },
        })
        await tx.foodItem.createMany({
          data: commonIngredients(created.id, input.starterLocale, categories),
        })
        return { group: created, defaultId }
      })
      return {
        ...group,
        metadataSynced: await syncMetadata(ctx.auth.userId, defaultId),
      }
    }),

  createCode: protectedProcedure.mutation(({ ctx }) =>
    ctx.db.groupInviteCode.create({
      data: {
        groupId: ctx.groupId,
        expiresAt: new Date(Date.now() + 31 * 24 * 60 * 60 * 1000),
        code: crypto.randomUUID(),
      },
    }),
  ),

  revokeCode: protectedProcedure
    .input(z.object({ code: z.string().uuid() }))
    .mutation(({ ctx, input }) =>
      ctx.db.groupInviteCode.deleteMany({
        where: { code: input.code, groupId: ctx.groupId },
      }),
    ),
})
