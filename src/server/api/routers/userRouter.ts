import {
  createTRPCRouter,
  protectedProcedure
} from "~/server/api/trpc";
import { zUpdateUser } from "~/types/validators";

export const userRouter = createTRPCRouter({
  getMe: protectedProcedure
    .query(async ({ ctx }) => {
      return ctx.db.user.findUniqueOrThrow({
        where: {
          id: ctx.auth.userId,
        },
        include: {
          group: { include: { users: { select: { id: true, name: true } } } },
        },
      });
    }),

  updateUser: protectedProcedure
    .input(zUpdateUser)
    .mutation(async ({ ctx, input }) => {
      const usr = await ctx.db.user.update({
        where: {
          id: ctx.auth.userId,
        },
        data: {
          name: input.name,
          phoneNumber: input.phoneNumber,
        },
      });
      return usr;
    }),
});
