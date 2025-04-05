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
        },
        include: {
          recipeItems:{include: {foodItem: true}},
        }
      })
    }),
  getAllRecipes: protectedProcedure
    .query(async ({ ctx }) => {
      return ctx.db.recipe.findMany({
      })
    })
});
