import {
  createTRPCRouter,
  authenticatedProcedure
} from "~/server/api/trpc";
import { zUpdateUser } from "~/types/validators";

export const userRouter = createTRPCRouter({
  getMe: authenticatedProcedure
    .query(async ({ ctx }) => {
      return ctx.db.user.findUnique({
        where: {
          id: ctx.auth.userId,
        },
        include: {
          group: { include: { users: { select: { id: true, name: true } } } },
        },
      });
    }),

  updateUser: authenticatedProcedure
    .input(zUpdateUser)
    .mutation(async ({ ctx, input }) => {
      const usr = await ctx.db.user.update({
        where: {
          id: ctx.auth.userId,
        },
        data: {
          name: input.name,
          phoneNumber: input.phoneNumber === "" ? null : input.phoneNumber,
          remindersEnabled: input.remindersEnabled,
        },
      });
      return usr;
    }),
});
