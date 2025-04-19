import { z } from "zod";

import {
  createTRPCRouter,
  protectedProcedure,
  publicProcedure,
} from "~/server/api/trpc";
import { zId } from "~/types/generalZod";

export const mealRouter = createTRPCRouter({
  getNextMeals: protectedProcedure
    .query(async ({ ctx }) => {
      return ctx.db.meal.findMany({
        where: {
          recipe: { groupId: ctx.session.user.groupId },
          datetime: {
            gte: new Date(new Date().setDate(new Date().getDate() - 1)),
            lte: new Date(new Date().setDate(new Date().getDate() + 21)),
          },
        },
        include: {
          recipe: true
        },
      });
    }),
});
