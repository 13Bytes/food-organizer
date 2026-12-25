import { createTRPCRouter, authenticatedProcedure } from "~/server/api/trpc"
import { zUpdateUser } from "~/types/validators"
import { TRPCError } from "@trpc/server"

export const userRouter = createTRPCRouter({
  getMe: authenticatedProcedure.query(async ({ ctx }) => {
    const user = await ctx.db.user.findUnique({
      where: { id: ctx.auth.userId },
      include: {
        memberships: {
          include: { group: { select: { name: true, timeZone: true } } },
          orderBy: { joinedAt: "asc" },
        },
      },
    })
    if (!user) return null
    const groupId = ctx.headers.get("x-household") ?? user.groupId
    const active = user.memberships.find((m) => m.groupId === groupId)
    if (groupId && !active) throw new TRPCError({ code: "FORBIDDEN" })
    const recipes = active
      ? await ctx.db.recipe.count({
          where: {
            isSnapshot: false,
            archivedAt: null,
            OR: [
              { groupId: active.groupId },
              { shares: { some: { recipientGroupId: active.groupId } } },
            ],
          },
        })
      : 0
    return {
      ...user,
      defaultGroupId: user.groupId,
      groupId,
      group: active ? { ...active.group, _count: { recipes } } : null,
      remindersEnabled: active?.remindersEnabled ?? user.remindersEnabled,
    }
  }),
  updateUser: authenticatedProcedure
    .input(zUpdateUser)
    .mutation(async ({ ctx, input }) => {
      const id = ctx.auth.userId
      return ctx.db.$transaction(async (tx) => {
        const user = await tx.user.update({
          where: { id },
          data: {
            name: input.name,
            phoneNumber: input.phoneNumber === "" ? null : input.phoneNumber,
          },
        })
        const groupId = ctx.headers.get("x-household") ?? user.groupId
        if (groupId && input.remindersEnabled !== undefined)
          await tx.groupMembership.update({
            where: { userId_groupId: { userId: id, groupId } },
            data: { remindersEnabled: input.remindersEnabled },
          })
        return user
      })
    }),
})
