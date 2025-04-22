import { z } from "zod";

import {
  createTRPCRouter,
  protectedProcedure,
  publicProcedure,
} from "~/server/api/trpc";
import { zId } from "~/types/generalZod";

export const listRouter = createTRPCRouter({
  getItemsLeftToBuy: protectedProcedure
    .query(async ({ ctx }) => {
      return await ctx.db.$transaction(async (tx) => {
        const requiredMeals = await tx.meal.findMany({
          where: {
            recipe: { groupId: ctx.session.user.groupId },
            datetime: {
              gte: new Date(new Date().setDate(new Date().getDate() - 1)),
              lte: new Date(new Date().setDate(new Date().getDate() + 21)),
            },
          },
          include: {
            recipe: {
              include:
              {
                recipeItems: { include: { foodItem: true } },
              }
            }
          },
        })

        const itemsLeftToBuy = await Promise.all(
          requiredMeals.map(async (meal) => {
            const requiredItems = meal.recipe.recipeItems;
            const allBoughtItems = await tx.boughtFoodItem.findMany({
              where: {
                mealId: meal.id,
                groupId: ctx.session.user.groupId,
                foodItemId: { in: requiredItems.map(item => item.foodItemId) },
              },
            });
            const allBoughtItemIds = allBoughtItems.map((item) => item.foodItemId);
            const itemsLeftToBuy = requiredItems.filter((reqItem) => !allBoughtItemIds.includes(reqItem.foodItemId))
            return {meal, itemsLeftToBuy}
          })
        );
        return itemsLeftToBuy
      })
    })

});
