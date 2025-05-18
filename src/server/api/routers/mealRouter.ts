import { z } from "zod";

import {
  createTRPCRouter,
  protectedProcedure,
  publicProcedure,
} from "~/server/api/trpc";
import { zId } from "~/types/generalZod";
import { zUpsertMeal } from "~/types/validators";
import { updateItemsLeftToBuy } from "./listRouter";

export const mealRouter = createTRPCRouter({
  getNextMeals: protectedProcedure
    .query(async ({ ctx }) => {
      return ctx.db.meal.findMany({
        where: {
          recipe: { groupId: ctx.groupId },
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
    .mutation(async (opts) => {
      const { ctx, input } = opts
      // Check if the recipe belongs to the user's group
      await ctx.db.recipe.findUniqueOrThrow({
        where: {
          id: input.recipeId,
          groupId: ctx.groupId,
        },
      })

      if (input.id) {
        return ctx.db.meal.update({
          where: {
            id: input.id,
            recipe: { groupId: ctx.groupId },
          },
          data: {
            recipeId: input.recipeId,
            servings: input.servings,
            datetime: input.datetime,
          }
        })
      }
      const meal = await ctx.db.meal.create({
        data: {
          recipeId: input.recipeId,
          servings: input.servings,
          datetime: input.datetime,
        }
      })
      await updateItemsLeftToBuy(opts)
      return meal
    }),

  deleteMeal: protectedProcedure
    .input(z.object({ id: zId }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.meal.delete({
        where: {
          id: input.id,
          recipe: { groupId: ctx.groupId },
        }
      })
    }),
});
