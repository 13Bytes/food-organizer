import { clerkClient } from "@clerk/nextjs/server";
import type { Prisma } from "@prisma/client";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { notifyShoppingChanged } from "~/server/services/shopping";
import { commonIngredients } from "~/app/_utils/group_bootstrapping";
import { authenticatedProcedure, createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import { zId } from "~/types/generalZod";
import { zJoinGroup, zUpsertGroup } from "~/types/validators";

// Claim synchronization is recoverable, and must never roll back committed membership.
async function syncMetadata(userId: string, groupId: string | null) {
  try {
    const client = await clerkClient();
    await client.users.updateUserMetadata(userId, { publicMetadata: { groupId } });
    return true;
  } catch {
    console.error("Household membership saved; session metadata synchronization failed.");
    return false;
  }
}

async function assignMembership(tx: Prisma.TransactionClient, userId: string, groupId: string) {
  await tx.user.upsert({ where: { id: userId }, create: { id: userId }, update: {} });
  const assignment = await tx.user.updateMany({
    where: { id: userId, groupId: null },
    data: { groupId },
  });
  if (assignment.count !== 1) {
    throw new TRPCError({ code: "CONFLICT", message: "Leave your current household before joining or creating another." });
  }
}

export const groupRouter = createTRPCRouter({
  getMyGroup: protectedProcedure.query(({ ctx }) => ctx.db.group.findUniqueOrThrow({
    where: { id: ctx.groupId },
    include: {
      users: { select: { id: true, name: true } },
      groupInviteCodes: { where: { expiresAt: { gt: new Date() } } },
    },
  })),

  get: protectedProcedure.input(zId).query(({ ctx, input }) => {
    if (input !== ctx.groupId) throw new TRPCError({ code: "NOT_FOUND", message: "Household not found." });
    return ctx.db.group.findUniqueOrThrow({ where: { id: ctx.groupId } });
  }),

  syncMembership: authenticatedProcedure.mutation(async ({ ctx }) => {
    const membership = await ctx.db.user.findUnique({ where: { id: ctx.auth.userId }, select: { groupId: true } });
    const groupId = membership?.groupId ?? null;
    return { groupId, metadataSynced: await syncMetadata(ctx.auth.userId, groupId) };
  }),

  joinGroup: authenticatedProcedure.input(zJoinGroup).mutation(async ({ ctx, input }) => {
    const groupId = await ctx.db.$transaction(async (tx) => {
      const invitation = await tx.groupInviteCode.findUnique({ where: { code: input.groupCode } });
      if (!invitation || invitation.expiresAt <= new Date()) {
        throw new TRPCError({ code: "FORBIDDEN", message: "This invitation is invalid or expired." });
      }
      await assignMembership(tx, ctx.auth.userId, invitation.groupId);
      // A conditional delete makes single-use consumption safe under concurrent joins.
      const consumed = await tx.groupInviteCode.deleteMany({ where: { code: input.groupCode, expiresAt: { gt: new Date() } } });
      if (consumed.count !== 1) throw new TRPCError({ code: "CONFLICT", message: "This invitation has already been used or revoked." });
      return invitation.groupId;
    });
    return { groupId, metadataSynced: await syncMetadata(ctx.auth.userId, groupId) };
  }),

  leaveGroup: protectedProcedure.mutation(async ({ ctx }) => {
    await ctx.db.user.update({ where: { id: ctx.auth.userId, groupId: ctx.groupId }, data: { groupId: null } });
    await notifyShoppingChanged(ctx.groupId);
    return { groupId: null, metadataSynced: await syncMetadata(ctx.auth.userId, null) };
  }),

  upsertGroup: authenticatedProcedure.input(zUpsertGroup).mutation(async ({ ctx, input }) => {
    const membership = await ctx.db.user.findUnique({ where: { id: ctx.auth.userId }, select: { groupId: true } });
    if (input.id) {
      if (membership?.groupId !== input.id) throw new TRPCError({ code: "NOT_FOUND", message: "Household not found." });
      const group = await ctx.db.group.update({ where: { id: input.id, users: { some: { id: ctx.auth.userId } } }, data: { name: input.name, description: input.description ?? "", timeZone: input.timeZone } });
      await notifyShoppingChanged(group.id);
      return { ...group, metadataSynced: await syncMetadata(ctx.auth.userId, group.id) };
    }
    if (membership?.groupId) {
      throw new TRPCError({ code: "CONFLICT", message: "Leave your current household before creating another." });
    }
    const group = await ctx.db.$transaction(async (tx) => {
      const created = await tx.group.create({ data: { name: input.name, description: input.description ?? "", timeZone: input.timeZone } });
      await assignMembership(tx, ctx.auth.userId, created.id);
      await tx.foodItem.createMany({ data: commonIngredients.map(item => ({ ...item, groupId: created.id })) });
      return created;
    });
    return { ...group, metadataSynced: await syncMetadata(ctx.auth.userId, group.id) };
  }),

  createCode: protectedProcedure.mutation(({ ctx }) => ctx.db.groupInviteCode.create({
    data: { groupId: ctx.groupId, expiresAt: new Date(Date.now() + 31 * 24 * 60 * 60 * 1000), code: crypto.randomUUID() },
  })),

  revokeCode: protectedProcedure.input(z.object({ code: z.string().uuid() })).mutation(({ ctx, input }) =>
    ctx.db.groupInviteCode.deleteMany({ where: { code: input.code, groupId: ctx.groupId } })),
});
