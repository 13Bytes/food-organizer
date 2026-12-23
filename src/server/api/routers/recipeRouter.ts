import { serializable } from "~/server/services/transactions"
import { TRPCError } from "@trpc/server"
import { z } from "zod"
import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc"
import {
  notifyShoppingChanged,
  shoppingRange,
} from "~/server/services/shopping"
import { zId, zObjId } from "~/types/generalZod"
import { zAddRecipeComment, zCreateRecipe, zRecipe } from "~/types/validators"

export const recipesRouter = createTRPCRouter({
  getRecipe: protectedProcedure.input(zObjId).query(async ({ ctx, input }) => {
    const recipe = await ctx.db.recipe.findUniqueOrThrow({
      where: { id: input.id, groupId: ctx.groupId },
      include: {
        recipeItems: { include: { foodItem: true } },
        comments: {
          include: { user: { select: { id: true, name: true } } },
          orderBy: { createdAt: "desc" },
        },
      },
    })
    return {
      ...recipe,
      recipeItems: recipe.recipeItems.map((item) => ({
        ...item,
        quantity: item.quantityPerServing * recipe.servings,
      })),
    }
  }),
  getRecipeItems: protectedProcedure
    .input(z.object({ recipeId: zId }))
    .query(async ({ ctx, input }) => {
      const recipe = await ctx.db.recipe.findUniqueOrThrow({
        where: { id: input.recipeId, groupId: ctx.groupId },
        include: { recipeItems: { include: { foodItem: true } } },
      })
      return recipe.recipeItems.map((item) => ({
        ...item,
        quantity: item.quantityPerServing * recipe.servings,
      }))
    }),
  createRecipe: protectedProcedure
    .input(zCreateRecipe)
    .mutation(async ({ ctx, input }) => {
      const recipe = await ctx.db.recipe.create({
        data: {
          name: input.name,
          description: input.description,
          image: input.image === "" ? null : (input.image ?? null),
          instructions: input.instructions,
          totalTimeMin: input.totalTimeMin,
          servings: input.servings,
          group: { connect: { id: ctx.groupId } },
          recipeItems: {
            create: input.recipeItems.map((item) => ({
              foodItem: {
                connect: { id: item.foodItemId, groupId: ctx.groupId },
              },
              quantityPerServing: item.quantity / input.servings,
              details: item.details,
            })),
          },
        },
      })
      await notifyShoppingChanged(ctx.groupId)
      return recipe
    }),
  updateRecipe: protectedProcedure
    .input(zRecipe)
    .mutation(async ({ ctx, input }) => {
      const recipe = await serializable(ctx.db, async (tx) => {
        const current = await tx.recipe.findUniqueOrThrow({
          where: { id: input.id, groupId: ctx.groupId },
          include: {
            recipeItems: {
              include: { _count: { select: { listItems: true } } },
            },
          },
        })
        const available = new Map(
          current.recipeItems.map((item) => [item.id, item]),
        )
        const assignments = input.recipeItems.map((item) => {
          // Older clients omit IDs: match each existing ingredient at most once.
          const existing = item.id
            ? available.get(item.id)
            : ([...available.values()].find(
                (old) =>
                  old.foodItemId === item.foodItemId &&
                  (old.details ?? "") === item.details,
              ) ??
              [...available.values()].find(
                (old) => old.foodItemId === item.foodItemId,
              ))
          if (item.id && !existing)
            throw new TRPCError({
              code: "BAD_REQUEST",
              message:
                "An ingredient row is invalid or repeated. Reload the recipe.",
            })
          if (existing) {
            available.delete(existing.id)
            if (
              existing.foodItemId !== item.foodItemId &&
              existing._count.listItems > 0
            )
              throw new TRPCError({
                code: "CONFLICT",
                message:
                  "This ingredient has purchases. Undo them first, or duplicate the recipe to keep its history.",
              })
          }
          return { item, existing }
        })
        if ([...available.values()].some((item) => item._count.listItems > 0))
          throw new TRPCError({
            code: "CONFLICT",
            message:
              "This ingredient has purchases. Undo them first, or duplicate the recipe to keep its history.",
          })
        // Verify all connected records before making any edits.
        const foodIds = [
          ...new Set(input.recipeItems.map((item) => item.foodItemId)),
        ]
        const count = await tx.foodItem.count({
          where: { id: { in: foodIds }, groupId: ctx.groupId },
        })
        if (count !== foodIds.length)
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "An ingredient is no longer available in your household.",
          })
        if (available.size)
          await tx.recipeFoodItem.deleteMany({
            where: {
              id: { in: [...available.keys()] },
              recipe: { groupId: ctx.groupId },
            },
          })
        for (const { item, existing } of assignments) {
          const data = {
            foodItem: {
              connect: { id: item.foodItemId, groupId: ctx.groupId },
            },
            quantityPerServing: item.quantity / input.servings,
            details: item.details,
          }
          if (existing)
            await tx.recipeFoodItem.update({
              where: {
                id: existing.id,
                recipeId: input.id,
                recipe: { groupId: ctx.groupId },
              },
              data,
            })
          else
            await tx.recipeFoodItem.create({
              data: {
                ...data,
                recipe: { connect: { id: input.id, groupId: ctx.groupId } },
              },
            })
        }
        return tx.recipe.update({
          where: { id: input.id, groupId: ctx.groupId },
          data: {
            name: input.name,
            description: input.description,
            ...(input.image !== undefined
              ? { image: input.image === "" ? null : input.image }
              : {}),
            instructions: input.instructions,
            totalTimeMin: input.totalTimeMin,
            servings: input.servings,
          },
        })
      })
      await notifyShoppingChanged(ctx.groupId)
      return recipe
    }),
  getAllRecipes: protectedProcedure
    .input(
      z
        .object({
          includeArchived: z.boolean().optional(),
          includeIngredients: z.boolean().optional(),
        })
        .optional(),
    )
    .query(async ({ ctx, input }) => {
      const range = shoppingRange(ctx.groupTimeZone)
      const options = {
        where: {
          groupId: ctx.groupId,
          ...(input?.includeArchived ? {} : { archivedAt: null }),
        },
        omit: { instructions: true },
        include: {
          meals: { where: { datetime: { gte: range.start, lt: range.end } } },
        },
        orderBy: { name: "asc" },
      } as const
      // The calendar and home page only need recipe summaries.
      if (!input?.includeIngredients) {
        const rows = await ctx.db.recipe.findMany(options)
        return rows.map((row) => ({ ...row, recipeItems: undefined }))
      }
      return ctx.db.recipe.findMany({
        ...options,
        include: {
          ...options.include,
          recipeItems: {
            where: { foodItem: { groupId: ctx.groupId } },
            select: { foodItem: { select: { name: true } } },
          },
        },
      })
    }),
  archiveRecipe: protectedProcedure
    .input(zObjId)
    .mutation(async ({ ctx, input }) => {
      const recipe = await ctx.db.recipe.update({
        where: { id: input.id, groupId: ctx.groupId },
        data: { archivedAt: new Date() },
      })
      await notifyShoppingChanged(ctx.groupId)
      return recipe
    }),
  restoreRecipe: protectedProcedure
    .input(zObjId)
    .mutation(async ({ ctx, input }) => {
      const recipe = await ctx.db.recipe.update({
        where: { id: input.id, groupId: ctx.groupId },
        data: { archivedAt: null },
      })
      await notifyShoppingChanged(ctx.groupId)
      return recipe
    }),
  duplicateRecipe: protectedProcedure
    .input(zObjId)
    .mutation(async ({ ctx, input }) => {
      const original = await ctx.db.recipe.findUniqueOrThrow({
        where: { id: input.id, groupId: ctx.groupId },
        include: { recipeItems: true },
      })
      return ctx.db.recipe.create({
        data: {
          name: `${original.name.slice(0, 184)} (copy)`,
          description: original.description,
          instructions: original.instructions,
          image: original.image,
          totalTimeMin: original.totalTimeMin,
          servings: original.servings,
          group: { connect: { id: ctx.groupId } },
          recipeItems: {
            create: original.recipeItems.map((item) => ({
              foodItem: {
                connect: { id: item.foodItemId, groupId: ctx.groupId },
              },
              quantityPerServing: item.quantityPerServing,
              details: item.details,
            })),
          },
        },
      })
    }),
  getLikes: protectedProcedure.input(zObjId).query(({ ctx, input }) =>
    ctx.db.likedRecipe.findMany({
      where: { recipeId: input.id, recipe: { groupId: ctx.groupId } },
      include: { user: { select: { name: true, id: true } } },
    }),
  ),
  like: protectedProcedure
    .input(z.object({ recipeId: zId }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.recipe.findUniqueOrThrow({
        where: { id: input.recipeId, groupId: ctx.groupId },
      })
      await ctx.db.likedRecipe.createMany({
        data: [{ recipeId: input.recipeId, userId: ctx.auth.userId }],
        skipDuplicates: true,
      })
      return ctx.db.likedRecipe.findUniqueOrThrow({
        where: {
          userId_recipeId: {
            userId: ctx.auth.userId,
            recipeId: input.recipeId,
          },
          recipe: { groupId: ctx.groupId },
        },
      })
    }),
  unlike: protectedProcedure
    .input(z.object({ recipeId: zId }))
    .mutation(({ ctx, input }) =>
      ctx.db.likedRecipe.deleteMany({
        where: {
          recipeId: input.recipeId,
          recipe: { groupId: ctx.groupId },
          userId: ctx.auth.userId,
        },
      }),
    ),
  getComments: protectedProcedure
    .input(z.object({ recipeId: zId }))
    .query(({ ctx, input }) =>
      ctx.db.recipeComment.findMany({
        where: { recipeId: input.recipeId, recipe: { groupId: ctx.groupId } },
        include: { user: { select: { name: true, id: true } } },
        orderBy: { createdAt: "desc" },
      }),
    ),
  addComment: protectedProcedure
    .input(zAddRecipeComment)
    .mutation(({ ctx, input }) =>
      ctx.db.recipeComment.create({
        data: {
          recipe: { connect: { id: input.recipeId, groupId: ctx.groupId } },
          user: { connect: { id: ctx.auth.userId } },
          comment: input.comment,
        },
      }),
    ),
  deleteComment: protectedProcedure
    .input(z.object({ commentId: zId }))
    .mutation(({ ctx, input }) =>
      ctx.db.recipeComment.delete({
        where: {
          id: input.commentId,
          recipe: { groupId: ctx.groupId },
          userId: ctx.auth.userId,
        },
      }),
    ),
})
