import { TRPCError } from "@trpc/server";
import { z } from "zod";

import {
  createTRPCRouter,
  protectedProcedure,
  publicProcedure,
} from "~/server/api/trpc";
import { zId, zObjId } from "~/types/generalZod";
import { zAddRecipeComment, zCreateRecipe, zFoodItem, zRecipe } from "~/types/validators";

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
          comments: { include: { user: { select: { id: true, name: true } } }, orderBy: { createdAt: "desc" } }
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
    }),

  getLikes: protectedProcedure
    .input(zObjId)
    .query(async ({ ctx, input }) => {
      return await ctx.db.likedRecipe.findMany({
        where: {
          recipeId: input.id,
          recipe: { groupId: ctx.groupId! }
        },
        include: {
          user: {
            select: {
              name: true,
              id: true,
            }
          }
        }
      })
    }),

  like: protectedProcedure
    .input(z.object({
      recipeId: zId
    }))
    .mutation(async ({ ctx, input }) => {
      return await ctx.db.$transaction(async (tx) => {
        // Check if user already liked the recipe
        const existingLike = await tx.likedRecipe.findMany({
          where: {
            recipeId: input.recipeId,
            recipe: { groupId: ctx.groupId! },
            userId: ctx.auth.userId
          },
        })
        if (existingLike.length > 0) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "You already liked this recipe",
          })
        }
        return await tx.likedRecipe.create({
          data: {
            recipe: { connect: { id: input.recipeId } },
            user: { connect: { id: ctx.auth.userId } }
          }
        })
      })
    }),

  unlike: protectedProcedure
    .input(z.object({
      recipeId: zId
    }))
    .mutation(async ({ ctx, input }) => {
      return await ctx.db.$transaction(async (tx) => {
        return await tx.likedRecipe.deleteMany({
          where: {
            recipeId: input.recipeId,
            recipe: { groupId: ctx.groupId! },
            userId: ctx.auth.userId
          }
        })
      })
    }),

  getComments: protectedProcedure
    .input(z.object({ recipeId: zId }))
    .query(async ({ ctx, input }) => {
      return await ctx.db.recipeComment.findMany({
        where: {
          recipeId: input.recipeId,
          recipe: { groupId: ctx.groupId }
        },
        include: {
          user: {
            select: {
              name: true,
              id: true,
            }
          }
        },
        orderBy: {
          createdAt: "desc"
        }
      })
    }),

  addComment: protectedProcedure
    .input(zAddRecipeComment)
    .mutation(async ({ ctx, input }) => {
      return await ctx.db.recipeComment.create({
        data: {
          recipe: { connect: { id: input.recipeId } },
          user: { connect: { id: ctx.auth.userId } },
          comment: input.comment,
        }
      })
    }
    ),

  deleteComment: protectedProcedure
    .input(z.object({
      commentId: zId
    }))
    .mutation(async ({ ctx, input }) => {
      return await ctx.db.recipeComment.delete({
        where: {
          id: input.commentId,
          userId: ctx.auth.userId
        }
      })
    }
    )

})
