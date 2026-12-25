import {
  reviewRecipe,
  materialize,
  pinImages,
} from "~/server/services/sharedRecipes"
import { serializable } from "~/server/services/transactions"
import { TRPCError } from "@trpc/server"
import { z } from "zod"
import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc"
import {
  notifyShoppingChanged,
  shoppingRange,
  shoppingRangeInput,
} from "~/server/services/shopping"
import { zId } from "~/types/generalZod"
import { zUpsertMeal } from "~/types/validators"

export const mealRouter = createTRPCRouter({
  getNextMeals: protectedProcedure
    .input(shoppingRangeInput)
    .query(({ ctx, input }) => {
      const range = shoppingRange(ctx.groupTimeZone, input)
      return ctx.db.meal.findMany({
        where: {
          groupId: ctx.groupId,
          recipe: { groupId: ctx.groupId },
          datetime: { gte: range.start, lt: range.end },
        },
        include: {
          recipe: {
            omit: {
              instructions: true,
              snapshotLines: true,
              createdById: true,
            },
          },
        },
        orderBy: [{ datetime: "asc" }, { id: "asc" }],
      })
    }),
  review: protectedProcedure
    .input(z.object({ recipeId: zId }))
    .query(async ({ ctx, input }) => {
      const { rows, version } = await reviewRecipe(
        ctx.db,
        ctx.groupId,
        input.recipeId,
      )
      return { version, rows: [...rows.values()] }
    }),
  upsertMeal: protectedProcedure
    .input(
      zUpsertMeal.extend({
        requestId: z.string().uuid().optional(),
        version: z.string().length(64).optional(),
        choices: z.record(z.string(), z.string()).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const groupId = ctx.groupId
      const meal = await serializable(ctx.db, async (tx) => {
        await tx.groupMembership.findUniqueOrThrow({
          where: { userId_groupId: { userId: ctx.auth.userId, groupId } },
        })
        if (input.requestId) {
          const previous = await tx.meal.findUnique({
            where: {
              groupId_requestId: { groupId, requestId: input.requestId },
            },
          })
          if (previous) return previous
        }
        const existing = input.id
          ? await tx.meal.findUniqueOrThrow({
              where: { groupId, id: input.id },
              include: {
                recipe: { select: { isSnapshot: true } },
                manualItems: { where: { groupId } },
                _count: { select: { boughtItems: true } },
              },
            })
          : null
        const same = existing?.recipeId === input.recipeId
        if (existing && !same) {
          if (
            existing._count.boughtItems ||
            existing.manualItems.some((i) => i.boughtAt)
          )
            throw new TRPCError({
              code: "CONFLICT",
              message:
                "Undo this meal's purchases before replacing its recipe.",
            })
          await tx.customListItem.deleteMany({
            where: { groupId, mealId: existing.id },
          })
        }
        let recipeId = input.recipeId
        const data = {
          datetime: input.datetime,
          servings: input.servings,
          requestId: input.requestId ?? null,
        }
        const local = await tx.recipe.findFirst({
          where: {
            id: recipeId,
            groupId,
            ...(same ? {} : { archivedAt: null, isSnapshot: false }),
          },
          select: { id: true },
        })
        if (!local) {
          const review = await reviewRecipe(tx, groupId, recipeId)
          if (review.version !== input.version)
            throw new TRPCError({
              code: "CONFLICT",
              message: "The recipe or ingredients changed. Review them again.",
            })
          const { lines, manual } = await materialize(
            tx,
            groupId,
            review,
            input.choices ?? {},
            true,
          )
          const source = review.recipe
          const snapshot = await tx.recipe.create({
            data: {
              group: { connect: { id: groupId } },
              isSnapshot: true,
              sourceRecipeId: recipeId,
              name: source.name,
              description: source.description,
              image: source.image,
              tags: source.tags,
              servings: source.servings,
              instructions: source.instructions,
              totalTimeMin: source.totalTimeMin,
              snapshotLines: JSON.stringify(source.recipeItems),
              recipeItems: { create: lines },
              pinnedImages: await pinImages(tx, source),
            },
          })
          recipeId = snapshot.id
          const saved = existing
            ? await tx.meal.update({
                where: { groupId, id: existing.id },
                data: { ...data, recipeId },
              })
            : await tx.meal.create({ data: { groupId, ...data, recipeId } })
          if (manual.length)
            await tx.customListItem.createMany({
              data: manual.map((m) => ({
                ...m,
                mealId: saved.id,
                quantity: m.quantityPerServing * input.servings,
              })),
            })
          if (existing?.recipe.isSnapshot)
            await tx.recipe.delete({
              where: { id: existing.recipeId, groupId, isSnapshot: true },
            })
          return saved
        }
        if (!existing)
          return tx.meal.create({ data: { groupId, recipeId, ...data } })
        if (same)
          for (const item of existing.manualItems) {
            if (!item.boughtAt && item.quantityPerServing !== null)
              await tx.customListItem.update({
                where: { id: item.id, groupId },
                data: { quantity: item.quantityPerServing * input.servings },
              })
          }
        const saved = await tx.meal.update({
          where: { groupId, id: existing.id },
          data: { ...data, recipeId },
        })
        if (!same && existing.recipe.isSnapshot)
          await tx.recipe.delete({
            where: { id: existing.recipeId, groupId, isSnapshot: true },
          })
        return saved
      })
      await notifyShoppingChanged(groupId)
      return meal
    }),
  deleteMeal: protectedProcedure
    .input(z.object({ id: zId }))
    .mutation(async ({ ctx, input }) => {
      const meal = await serializable(ctx.db, async (tx) => {
        const existing = await tx.meal.findUniqueOrThrow({
          where: {
            id: input.id,
            groupId: ctx.groupId,
            recipe: { groupId: ctx.groupId },
          },
          include: {
            _count: {
              select: {
                manualItems: {
                  where: { groupId: ctx.groupId, boughtAt: { not: null } },
                },
                boughtItems: { where: { groupId: ctx.groupId } },
              },
            },
          },
        })
        if (existing._count.boughtItems > 0 || existing._count.manualItems)
          throw new TRPCError({
            code: "CONFLICT",
            message: "Undo this meal's purchases before deleting it.",
          })
        const removed = await tx.meal.delete({
          where: {
            id: input.id,
            groupId: ctx.groupId,
            recipe: { groupId: ctx.groupId },
          },
        })
        await tx.recipe.deleteMany({
          where: {
            id: existing.recipeId,
            groupId: ctx.groupId,
            isSnapshot: true,
            meals: { none: {} },
          },
        })
        return removed
      })
      await notifyShoppingChanged(ctx.groupId)
      return meal
    }),
})
