import {
  visibleRecipe,
  defaultHousehold,
  grantRows,
  savedLines,
  reviewRecipe,
  materialize,
  pinImages,
} from "~/server/services/sharedRecipes"
import { serializable } from "~/server/services/transactions"
import { recipeTags } from "~/lib/recipeTags"
import { TRPCError } from "@trpc/server"
import { z } from "zod"
import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc"
import {
  notifyShoppingChanged,
  notifyRecipesChanged,
  shoppingRange,
} from "~/server/services/shopping"
import { zId, zObjId } from "~/types/generalZod"
import { zAddRecipeComment, zCreateRecipe, zRecipe } from "~/types/validators"

export const recipesRouter = createTRPCRouter({
  getTags: protectedProcedure.query(async ({ ctx }) => {
    const recipes = await ctx.db.recipe.findMany({
      where: {
        ...visibleRecipe(ctx.groupId),
        isSnapshot: false,
        tags: { not: null },
      },
      select: { tags: true },
    })
    return recipeTags(recipes.map(({ tags }) => tags).join(",")).sort((a, b) =>
      a.localeCompare(b),
    )
  }),
  getRecipe: protectedProcedure.input(zObjId).query(async ({ ctx, input }) => {
    const recipe = await ctx.db.recipe.findUniqueOrThrow({
      where: { id: input.id, ...visibleRecipe(ctx.groupId) },
      include: {
        recipeItems: {
          include: {
            foodItem: { select: { name: true, unit: true, details: true } },
          },
        },
        comments: {
          where: { recipe: { groupId: ctx.groupId, isSnapshot: false } },
          include: { user: { select: { id: true, name: true } } },
          orderBy: { createdAt: "desc" },
        },
      },
    })
    const shared = recipe.groupId !== ctx.groupId
    const readOnly = shared || recipe.isSnapshot
    const lines = recipe.isSnapshot
      ? savedLines.parse(JSON.parse(recipe.snapshotLines ?? "[]") as unknown)
      : recipe.recipeItems
    return {
      ...recipe,
      shared,
      readOnly,
      groupId: shared ? null : recipe.groupId,
      createdById: undefined,
      snapshotLines: undefined,
      canShare:
        !readOnly &&
        !recipe.archivedAt &&
        recipe.createdById === ctx.auth.userId,
      recipeItems: lines.map((item) => ({
        id: item.id,
        details: item.details,
        quantityPerServing: item.quantityPerServing,
        foodItem: item.foodItem,
        foodItemId:
          !readOnly && "foodItemId" in item ? String(item.foodItemId) : "",
        quantity: item.quantityPerServing * recipe.servings,
      })),
    }
  }),
  shareSettings: protectedProcedure
    .input(zObjId)
    .query(async ({ ctx, input }) => {
      const recipe = await ctx.db.recipe.findUniqueOrThrow({
        where: { id: input.id, groupId: ctx.groupId, isSnapshot: false },
        select: {
          createdById: true,
          shares: { select: { recipientGroupId: true } },
        },
      })
      const canShare = recipe.createdById === ctx.auth.userId
      const memberships = canShare
        ? await ctx.db.groupMembership.findMany({
            where: { userId: ctx.auth.userId, groupId: { not: ctx.groupId } },
            select: { groupId: true, group: { select: { name: true } } },
          })
        : []
      return {
        canShare,
        options: memberships.map((m) => ({
          id: m.groupId,
          name: m.group.name,
          selected: recipe.shares.some((s) => s.recipientGroupId === m.groupId),
        })),
        count: recipe.shares.length,
      }
    }),
  setShares: protectedProcedure
    .input(z.object({ id: zId, groups: z.array(zId).max(200) }))
    .mutation(async ({ ctx, input }) => {
      const groupId = ctx.groupId
      const affected = await serializable(ctx.db, async (tx) => {
        const recipe = await tx.recipe.findUniqueOrThrow({
          where: {
            id: input.id,
            groupId,
            isSnapshot: false,
            archivedAt: null,
            group: { memberships: { some: { userId: ctx.auth.userId } } },
          },
          select: {
            createdById: true,
            shares: { select: { recipientGroupId: true } },
          },
        })
        if (recipe.createdById !== ctx.auth.userId && input.groups.length)
          throw new TRPCError({ code: "FORBIDDEN" })
        const grants = await grantRows(
          tx,
          ctx.auth.userId,
          groupId,
          input.groups,
        )
        await tx.recipeShare.deleteMany({
          where: { recipeId: input.id, recipe: { groupId } },
        })
        if (grants.length)
          await tx.recipeShare.createMany({
            data: grants.map((g) => ({ ...g, recipeId: input.id })),
          })
        return [
          groupId,
          ...input.groups,
          ...recipe.shares.map((g) => g.recipientGroupId),
        ]
      })
      await notifyRecipesChanged(affected)
    }),
  removeShared: protectedProcedure
    .input(zObjId)
    .mutation(async ({ ctx, input }) => {
      const where = { recipeId: input.id, recipientGroupId: ctx.groupId }
      const grant = await ctx.db.recipeShare.findFirst({
        where,
        select: { recipe: { select: { groupId: true } } },
      })
      await ctx.db.recipeShare.deleteMany({ where })
      if (grant) await notifyRecipesChanged([ctx.groupId, grant.recipe.groupId])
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
    .input(
      zCreateRecipe.extend({
        saveInCurrent: z.boolean().optional(),
        previousHousehold: zId.optional(),
        shareWith: z.array(zId).max(200).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const recipe = await serializable(ctx.db, async (tx) => {
        const owner = input.saveInCurrent
          ? ctx.groupId
          : await defaultHousehold(tx, ctx.auth.userId)
        if (ctx.groupId !== owner)
          throw new TRPCError({
            code: "CONFLICT",
            message:
              "Your default household changed. Reopen the recipe editor.",
          })
        const grants = await grantRows(
          tx,
          ctx.auth.userId,
          owner,
          input.shareWith ?? [],
        )
        return tx.recipe.create({
          data: {
            name: input.name,
            createdBy: { connect: { id: ctx.auth.userId } },
            shares: { create: grants },
            pinnedImages:
              input.previousHousehold && input.previousHousehold !== owner
                ? await pinImages(
                    tx,
                    {
                      groupId: input.previousHousehold,
                      image: input.image ?? null,
                      instructions: input.instructions,
                    },
                    ctx.auth.userId,
                  )
                : undefined,
            tags: input.tags,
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
      })
      await notifyRecipesChanged([ctx.groupId, ...(input.shareWith ?? [])])
      return recipe
    }),
  updateRecipe: protectedProcedure
    .input(zRecipe)
    .mutation(async ({ ctx, input }) => {
      const recipe = await serializable(ctx.db, async (tx) => {
        const current = await tx.recipe.findUniqueOrThrow({
          where: { id: input.id, groupId: ctx.groupId, isSnapshot: false },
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
          include: { shares: { select: { recipientGroupId: true } } },
          where: { id: input.id, groupId: ctx.groupId, isSnapshot: false },
          data: {
            name: input.name,
            tags: input.tags,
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
      const { shares, ...updated } = recipe
      await Promise.all([
        notifyShoppingChanged(ctx.groupId),
        notifyRecipesChanged([
          ctx.groupId,
          ...shares.map((g) => g.recipientGroupId),
        ]),
      ])
      return updated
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
      const dates = { gte: range.start, lt: range.end }
      const rows = await ctx.db.recipe.findMany({
        where: {
          ...visibleRecipe(ctx.groupId),
          isSnapshot: false,
          ...(input?.includeArchived ? {} : { archivedAt: null }),
        },
        select: {
          id: true,
          groupId: true,
          name: true,
          description: true,
          tags: true,
          image: true,
          servings: true,
          totalTimeMin: true,
          archivedAt: true,
          meals: { where: { groupId: ctx.groupId, datetime: dates } },
          recipeItems: { select: { foodItem: { select: { name: true } } } },
        },
        orderBy: { name: "asc" },
      })
      const plans = rows.some((row) => row.groupId !== ctx.groupId)
        ? await ctx.db.meal.findMany({
            where: {
              groupId: ctx.groupId,
              datetime: dates,
              recipe: { groupId: ctx.groupId, isSnapshot: true },
            },
            include: { recipe: { select: { sourceRecipeId: true } } },
          })
        : []
      return rows.map(({ groupId, ...row }) => ({
        ...row,
        shared: groupId !== ctx.groupId,
        recipeItems: input?.includeIngredients ? row.recipeItems : undefined,
        meals:
          groupId === ctx.groupId
            ? row.meals
            : plans.filter((m) => m.recipe.sourceRecipeId === row.id),
      }))
    }),
  archiveRecipe: protectedProcedure
    .input(zObjId)
    .mutation(async ({ ctx, input }) => {
      const grants = await ctx.db.recipeShare.findMany({
        where: { recipeId: input.id, recipe: { groupId: ctx.groupId } },
        select: { recipientGroupId: true },
      })
      const recipe = await ctx.db.recipe.update({
        where: { id: input.id, groupId: ctx.groupId, isSnapshot: false },
        data: { archivedAt: new Date(), shares: { deleteMany: {} } },
      })
      await notifyRecipesChanged([
        ctx.groupId,
        ...grants.map((g) => g.recipientGroupId),
      ])
      return recipe
    }),
  restoreRecipe: protectedProcedure
    .input(zObjId)
    .mutation(async ({ ctx, input }) => {
      const recipe = await ctx.db.recipe.update({
        where: { id: input.id, groupId: ctx.groupId, isSnapshot: false },
        data: { archivedAt: null },
      })
      await notifyRecipesChanged([ctx.groupId])
      return recipe
    }),
  duplicateRecipe: protectedProcedure
    .input(zObjId)
    .mutation(async ({ ctx, input }) => {
      const copy = await serializable(ctx.db, async (tx) => {
        const groupId = await defaultHousehold(tx, ctx.auth.userId)
        await tx.groupMembership.findUniqueOrThrow({
          where: {
            userId_groupId: { userId: ctx.auth.userId, groupId: ctx.groupId },
          },
        })
        const original = await tx.recipe.findUniqueOrThrow({
          where: { id: input.id, groupId: ctx.groupId, isSnapshot: false },
          include: {
            recipeItems: true,
            pinnedImages: { select: { id: true } },
          },
        })
        let lines = original.recipeItems.map(
          ({ foodItemId, details, quantityPerServing }) => ({
            foodItemId,
            details,
            quantityPerServing,
          }),
        )
        let pins = original.pinnedImages
        if (groupId !== ctx.groupId) {
          const review = await reviewRecipe(tx, groupId, input.id, ctx.groupId)
          const choices = Object.fromEntries(
            [...review.rows.values()].map((row) => [row.id, "create"]),
          )
          lines = (await materialize(tx, groupId, review, choices, false)).lines
          pins = pins.concat((await pinImages(tx, original)).connect)
        }
        return tx.recipe.create({
          data: {
            name: original.name.slice(0, 184) + " (copy)",
            description: original.description,
            tags: recipeTags(original.tags).join(", "),
            instructions: original.instructions,
            image: original.image,
            totalTimeMin: original.totalTimeMin,
            servings: original.servings,
            group: { connect: { id: groupId } },
            createdBy: { connect: { id: ctx.auth.userId } },
            recipeItems: { create: lines },
            pinnedImages: { connect: pins },
          },
        })
      })
      await notifyRecipesChanged([copy.groupId])
      return copy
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
