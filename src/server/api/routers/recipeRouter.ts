import { z } from "zod";

import {
  createTRPCRouter,
  protectedProcedure,
  publicProcedure,
} from "~/server/api/trpc";
import { zId } from "~/types/generalZod";
import { zCreateRecipe, zFoodItem, zRecipe } from "~/types/validators";

export const recipesRouter = createTRPCRouter({
  getRecipe: protectedProcedure
    .input(z.object({ id: zId }))
    .query(async ({ ctx, input }) => {
      const recipe = await ctx.db.recipe.findUniqueOrThrow({
        where: {
          id: input.id,
          groupId: ctx.groupId
        },
        include: {
          recipeItems: { include: { foodItem: true } },
        }
      })
      return {
        ...recipe,
        recipeItems: recipe.recipeItems.map((item) => ({
          ...item,
          quantity: item.quantityPerServing * recipe.servings
        }))
      }
    }),

  getRecipeItems: protectedProcedure
    .input(z.object({ recipeId: zId }))
    .query(async ({ ctx, input }) => {
      // Check if user has access to recipe
      const recipe = await ctx.db.recipe.findUniqueOrThrow({
        where: {
          id: input.recipeId,
          groupId: ctx.groupId
        },
      })
      const recipeItems = await ctx.db.recipeFoodItem.findMany({
        where: {
          recipeId: input.recipeId,
        },
        include: {
          foodItem: true
        }
      })
      return recipeItems.map((item) => ({
        ...item,
        quantity: item.quantityPerServing * recipe.servings
      }))
    }),

  createRecipe: protectedProcedure
    .input(zCreateRecipe)
    .mutation(async ({ ctx, input }) => {
      return await ctx.db.recipe.create({
        data: {
          name: input.name,
          description: input.description,
          instructions: input.instructions,
          totalTimeMin: input.totalTimeMin,
          servings: input.servings,
          group: { connect: { id: ctx.groupId } },
          recipeItems: {
            create: input.recipeItems.map((item) => ({
              foodItem: { connect: { id: item.foodItemId } },
              quantityPerServing: item.quantity / input.servings,
              details: item.details,
            }))
          }
        }
      })
    }),

  updateRecipe: protectedProcedure
    .input(zRecipe)
    .mutation(async ({ ctx, input }) => {
      return await ctx.db.$transaction(async (tx) => {
        await tx.recipeFoodItem.deleteMany({
          where: {
            recipeId: input.id,
            recipe: { groupId: ctx.groupId }
          }
        })
        return await tx.recipe.update({
          where: {
            id: input.id,
            groupId: ctx.groupId
          },
          data: {
            name: input.name,
            description: input.description,
            instructions: input.instructions,
            totalTimeMin: input.totalTimeMin,
            servings: input.servings,
            recipeItems: {
              create: input.recipeItems.map((item) => ({
                foodItem: { connect: { id: item.foodItemId } },
                quantityPerServing: item.quantity / input.servings,
                details: item.details,
              }))
            }
          }
        })
      })
    }),

  getAllRecipes: protectedProcedure
    .query(async ({ ctx }) => {
      return ctx.db.recipe.findMany({
        where: {
          groupId: ctx.groupId
        },
        include: {
          meals: {
            where: {
              datetime: {
                gte: new Date(new Date().setHours(0, 0, 0, 0)),
                lte: new Date(new Date().setDate(new Date().getDate() + 7))
              }
            }
          }
        },
        orderBy: {
          name: "asc"
        }
      })
    })
});
