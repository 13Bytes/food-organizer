import { z } from "zod";

import {
  createTRPCRouter,
  protectedProcedure,
  publicProcedure,
} from "~/server/api/trpc";
import { zId } from "~/types/generalZod";
import { zUpsertMeal } from "~/types/validators";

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

  upsertMeal: protectedProcedure
    .input(zUpsertMeal)
    .mutation(async ({ ctx, input }) => {
      // Check if the recipe belongs to the user's group
      await ctx.db.recipe.findUniqueOrThrow({
        where: {
          id: input.recipeId,
          groupId: ctx.session.user.groupId,
        },
      })

      if (input.id) {
        return ctx.db.meal.update({
          where: {
            id: input.id,
            recipe: { groupId: ctx.session.user.groupId },
          },
          data: {
            recipeId: input.recipeId,
            servings: input.servings,
            datetime: input.datetime,
          }
        })
      }
      return ctx.db.meal.create({
        data: {
          recipeId: input.recipeId,
          servings: input.servings,
          datetime: input.datetime,
        }
      })
    }),

  deleteMeal: protectedProcedure
    .input(z.object({ id: zId }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.meal.delete({
        where: {
          id: input.id,
          recipe: { groupId: ctx.session.user.groupId },
        }
      })
    }),
});
