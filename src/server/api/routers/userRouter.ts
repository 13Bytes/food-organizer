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
          id: ctx.session.user.id,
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
          id: ctx.session.user.id,
        },
        data: {
          name: input.name,
          phoneNumber: input.phoneNumber,
        },
      });
      return usr;
    }),
});
