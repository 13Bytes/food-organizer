import { z } from "zod";

import {
  createTRPCRouter,
  protectedProcedure
} from "~/server/api/trpc";
import { zId } from "~/types/generalZod";
import { zAddBoughtItem } from "~/types/validators";

export const listRouter = createTRPCRouter({
  getItemsLeftToBuy: protectedProcedure
    .query(async ({ ctx }) => {
      return await ctx.db.$transaction(async (tx) => {
        const requiredMeals = await tx.meal.findMany({
          where: {
            recipe: { groupId: ctx.groupId },
            datetime: {
              gte: new Date(new Date().setHours(0, 0, 0, 0)),
              lte: new Date(new Date().setDate(new Date().getDate() + 21)),
            },
          },
          include: {
            recipe: {
              include:
              {
                recipeItems: {
                  select: {
                    foodItem: true, foodItemId: true, id: true, quantityPerServing: true, details: true
                  },
                  where: {
                    foodItem: { shoppingIgnore: false }
                  }
                },
              },
              omit: {
                instructions: true,
                totalTimeMin: true,
                groupId: true,
                image: true,
                description: true,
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
                groupId: ctx.groupId,
                recipeItem: { foodItemId: { in: requiredItems.map(item => item.foodItemId) } }
              },
              include: {
                recipeItem: {
                  include: {
                    foodItem: true
                  }
                }
              }
            });
            const allBoughtItemIds = allBoughtItems.map((item) => item.recipeItem.foodItemId);
            const itemsLeftToBuyWithoutQuantity = requiredItems.filter((reqItem) => !allBoughtItemIds.includes(reqItem.foodItemId))
            const itemsLeftToBuy = itemsLeftToBuyWithoutQuantity.map((item) => ({
              ...item,
              quantity: item.quantityPerServing * meal.servings,
              mealId: meal.id,
              meal: meal.recipe.name,
              requiredAt: meal.datetime,
            }))
            return itemsLeftToBuy
          })
        );
        const flattenedItems = itemsLeftToBuy.reduce(function (acc, item) {
          return acc.concat(item);
        }, []);
        return flattenedItems
      })
    }),

  addBoughtItem: protectedProcedure
    .input(zAddBoughtItem)
    .mutation(async ({ ctx, input }) => {
      return ctx.db.boughtFoodItem.create({
        data: {
          recipeItemId: input.recipeItemId,
          mealId: input.mealId,
          groupId: ctx.groupId!,
        }
      });
    }),

  getRecentlyBoughtItems: protectedProcedure
    .query(async ({ ctx }) => {
      const boughtItems = await ctx.db.boughtFoodItem.findMany({
        where: {
          groupId: ctx.groupId,
          createdAt: {
            gte: new Date(new Date().setDate(new Date().getDate() - 1))
          }
        },
        include: {
          recipeItem: {
            include: {
              foodItem: true,
            }
          },
          meal: {
            include: {
              recipe: { select: { name: true, id: true, servings: true } }
            }
          }
        },
        orderBy: {
          createdAt: 'desc'
        }
      });
      return boughtItems.map(item => ({
        ...item,
        quantity: item.recipeItem.quantityPerServing * item.meal.servings,
      }));
    }),

  removeBoughtItem: protectedProcedure
    .input(z.object({
      id: zId
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.boughtFoodItem.delete({
        where: {
          id: input.id,
          groupId: ctx.groupId
        }
      });
    }),
});
