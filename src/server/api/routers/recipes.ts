import { z } from "zod";

import {
  createTRPCRouter,
  protectedProcedure,
  publicProcedure,
} from "~/server/api/trpc";
import { zId } from "~/types/generalZod";

export const recipesRouter = createTRPCRouter({
  getRecipe: protectedProcedure
    .input(z.object({ id: zId }))
    .query(async ({ ctx, input }) => {
      return ctx.db.recipe.findUniqueOrThrow({
        where: {
          id: input.id,
          groupId: ctx.session.user.groupId
        },
        include: {
          recipeItems: { include: { foodItem: true } },
        }
      })
    }),

  getRecipeItems: protectedProcedure
    .input(z.object({ recipeId: zId }))
    .query(async ({ ctx, input }) => {
      // Check if user has access to recipe
      await ctx.db.recipe.findUniqueOrThrow({
        where: {
          id: input.recipeId,
          groupId: ctx.session.user.groupId
        },
      })
      return ctx.db.recipeFoodItem.findMany({
        where: {
          recipeId: input.recipeId,
        },
        include: {
          foodItem: true
        }
      })
    }),

    updateRecipeItem: protectedProcedure
    .input(z.object({ id: zId.optional(), recipeId: zId, foodItem: zId, quantityPerServing: z.number().nonnegative(), details: z.string() }))
    .mutation(async ({ ctx, input }) => {
      if(!!input.id){
        // If id is provided, update the food item
        return ctx.db.recipeFoodItem.update({
          where: {
            id: input.id,
            recipe: { groupId: ctx.session.user.groupId }
          },
          data: {
            foodItem: { connect: { id: input.foodItem } },
            quantityPerServing: input.quantityPerServing,
            details: input.details,
          }
        })
      }
      else{
        return ctx.db.recipeFoodItem.create({
          data: {
            recipe: { connect: { id: input.recipeId } },
            foodItem: { connect: { id: input.foodItem } },
            quantityPerServing: input.quantityPerServing,
            details: input.details,
          }
        });
      }
    }),


  getAllRecipes: protectedProcedure
    .query(async ({ ctx }) => {
      return ctx.db.recipe.findMany({
        where: {
          groupId: ctx.session.user.groupId
        }
      })
    })
});
