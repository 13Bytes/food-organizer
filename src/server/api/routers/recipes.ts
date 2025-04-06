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
  getAllRecipes: protectedProcedure
    .query(async ({ ctx }) => {
      return ctx.db.recipe.findMany({
        where: {
          groupId: ctx.session.user.groupId
        }
      })
    })
});
