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

  getAllRecipes: protectedProcedure
    .query(async ({ ctx }) => {
      return ctx.db.recipe.findMany({
        where: {
          groupId: ctx.session.user.groupId
        }
      })
    })
});
