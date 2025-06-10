import { clerkClient } from '@clerk/nextjs/server';
import type { Prisma } from "@prisma/client";
import { TRPCError } from "@trpc/server";
import { commonIngredients } from '~/app/_utils/group_bootstrapping';
import {
  createTRPCRouter,
  protectedProcedure
} from "~/server/api/trpc";
import { zId, type zIdType } from "~/types/generalZod";
import { zJoinGroup, zUpsertGroup } from "~/types/validators";

const client = await clerkClient()

const finishOnboarding = async (tx: Prisma.TransactionClient, userID: zIdType, groupId: zIdType) => {
  await tx.user.upsert({
    where: {
      id: userID
    },
    update: {
      group: { connect: { id: groupId } },
    },
    create: {
      id: userID,
      group: { connect: { id: groupId } },
    },
  })
  await client.users.updateUser(userID, {
    publicMetadata: {
      groupId: groupId
    },
  })
}

export const groupRouter = createTRPCRouter({
  getMyGroup: protectedProcedure
    .query(async ({ ctx, input }) => {
      return ctx.db.group.findUniqueOrThrow({
        where: {
          id: ctx.groupId
        },
        include: {
          users: { select: { id: true, name: true } },
          groupInviteCodes: {
            where: {
              expiresAt: {
                gte: new Date()
              }
            }
          }
        }
      })
    }),

  get: protectedProcedure
    .input(zId)
    .query(async ({ ctx, input }) => {
      return ctx.db.group.findUniqueOrThrow({
        where: {
          id: input
        }
      })
    }),

  joinGroup: protectedProcedure
    .input(zJoinGroup)
    .mutation(async ({ ctx, input }) => {
      return await ctx.db.$transaction(async (tx) => {
        const invitation = await tx.groupInviteCode.findUniqueOrThrow({
          where: {
            code: input.groupCode,
          },
          include: {
            group: true
          }
        })
        if (invitation.expiresAt < new Date()) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "This group invite code has expired",
          })
        }
        await tx.groupInviteCode.delete({
          where: {
            code: input.groupCode,
          }
        })
        await finishOnboarding(tx, ctx.auth.userId, invitation.groupId)
      })
    }),

  leaveGroup: protectedProcedure
    .mutation(async ({ ctx }) => {
      return await ctx.db.$transaction(async (tx) => {
        await tx.user.update({
          where: {
            id: ctx.auth.userId,
            groupId: ctx.groupId!,
          },
          data: {
            groupId: null,
          },
        })
        await client.users.updateUser(ctx.auth.userId, {
          publicMetadata: {
            groupId: undefined
          },
        })
      })
    }),

  upsertGroup: protectedProcedure
    .input(zUpsertGroup)
    .mutation(async ({ ctx, input }) => {
      if (input.id) {
        return ctx.db.group.update({
          where: {
            id: input.id,
          },
          data: {
            ...input
          }
        })
      }

      if (!!ctx.groupId) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You are already in a group - You can't create a new one",
        })
      }
      return await ctx.db.$transaction(async (tx) => {
        const group = await tx.group.create({
          data: {
            id: input.id!,
            name: input.name,
            description: input.description ?? "",
          }
        })
        await tx.foodItem.createMany({
          data: commonIngredients.map(item => ({
            ...item,
            groupId: group.id
          }))
        })
        await finishOnboarding(tx, ctx.auth.userId, group.id)
        return group
      })
    }),

  createCode: protectedProcedure
    .mutation(async ({ ctx }) => {
      const uuid = crypto.randomUUID();
      return await ctx.db.groupInviteCode.create({
        data: {
          groupId: ctx.groupId!,
          expiresAt: new Date(new Date().setDate(new Date().getDate() + 31)),
          code: uuid,
        }
      })
    }),
})
