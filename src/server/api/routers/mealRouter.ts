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
          recipe: { groupId: ctx.groupId },
          datetime: { gte: range.start, lt: range.end },
        },
        include: { recipe: { omit: { instructions: true } } },
        orderBy: [{ datetime: "asc" }, { id: "asc" }],
      })
    }),
  upsertMeal: protectedProcedure
    .input(zUpsertMeal)
    .mutation(async ({ ctx, input }) => {
      const meal = await serializable(ctx.db, async (tx) => {
        const existing = input.id
          ? await tx.meal.findUniqueOrThrow({
              where: { id: input.id, recipe: { groupId: ctx.groupId } },
              include: {
                _count: {
                  select: { boughtItems: { where: { groupId: ctx.groupId } } },
                },
              },
            })
          : null
        // Archived recipes remain available to meals already planned with that recipe.
        await tx.recipe.findUniqueOrThrow({
          select: { id: true },
          where: {
            id: input.recipeId,
            groupId: ctx.groupId,
            ...(existing?.recipeId === input.recipeId
              ? {}
              : { archivedAt: null }),
          },
        })
        if (
          existing &&
          existing.recipeId !== input.recipeId &&
          existing._count.boughtItems > 0
        ) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "Undo this meal's purchases before replacing its recipe.",
          })
        }
        const data = {
          recipeId: input.recipeId,
          servings: input.servings,
          datetime: input.datetime,
        }
        return input.id
          ? tx.meal.update({
              where: { id: input.id, recipe: { groupId: ctx.groupId } },
              data,
            })
          : tx.meal.create({ data })
      })
      await notifyShoppingChanged(ctx.groupId)
      return meal
    }),
  deleteMeal: protectedProcedure
    .input(z.object({ id: zId }))
    .mutation(async ({ ctx, input }) => {
      const meal = await serializable(ctx.db, async (tx) => {
        const existing = await tx.meal.findUniqueOrThrow({
          where: { id: input.id, recipe: { groupId: ctx.groupId } },
          include: {
            _count: {
              select: { boughtItems: { where: { groupId: ctx.groupId } } },
            },
          },
        })
        if (existing._count.boughtItems > 0)
          throw new TRPCError({
            code: "CONFLICT",
            message: "Undo this meal's purchases before deleting it.",
          })
        return tx.meal.delete({
          where: { id: input.id, recipe: { groupId: ctx.groupId } },
        })
      })
      await notifyShoppingChanged(ctx.groupId)
      return meal
    }),
})
