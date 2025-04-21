import { z } from "zod";

import {
  createTRPCRouter,
  protectedProcedure,
  publicProcedure,
} from "~/server/api/trpc";
import { zId } from "~/types/generalZod";

export const userRouter = createTRPCRouter({
  getMe: protectedProcedure
    .query(async ({ ctx }) => {
      return ctx.db.user.findUniqueOrThrow({
        where: {
          id: ctx.session.user.id,
        },
        include: {
          group: {include: {users: {select: {id: true, name: true}}}},
        },
      });
    }),
});
