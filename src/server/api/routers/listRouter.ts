import { serializable } from "~/server/services/transactions"
import { TRPCError } from "@trpc/server"
import { z } from "zod"
import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc"
import { redisShoppingChanges } from "~/server/redis"
import {
  notifyShoppingChanged,
  readShoppingList,
  shoppingRangeInput,
  type ShoppingContext,
} from "~/server/services/shopping"
import { zObjId } from "~/types/generalZod"
import { zAddBoughtItem, zUpsertCustomListItem } from "~/types/validators"

type MemberContext = ShoppingContext & { auth: { userId: string } }
async function* changes(
  ctx: MemberContext,
  signal?: AbortSignal,
  recipes = false,
) {
  for await (const event of redisShoppingChanges.subscribe({
    identifier: recipes ? "recipes:" + ctx.groupId : ctx.groupId,
    abortSignal: signal,
  })) {
    const member = await ctx.db.groupMembership.findUnique({
      where: {
        userId_groupId: { userId: ctx.auth.userId, groupId: ctx.groupId },
      },
      select: { groupId: true },
    })
    if (member?.groupId !== ctx.groupId)
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "Your household membership changed. Refresh to continue.",
      })
    yield event
  }
}

async function purchaseItems(
  ctx: ShoppingContext,
  inputs: z.infer<typeof zAddBoughtItem>[],
) {
  const pairs = [
    ...new Map(
      inputs.map((item) => [`${item.mealId}:${item.recipeItemId}`, item]),
    ).values(),
  ]
  const result = await serializable(ctx.db, async (tx) => {
    const meals = await tx.meal.findMany({
      where: {
        groupId: ctx.groupId,
        id: { in: pairs.map((item) => item.mealId) },
        recipe: { groupId: ctx.groupId },
      },
      select: {
        id: true,
        servings: true,
        recipe: {
          select: {
            recipeItems: {
              where: {
                id: { in: pairs.map((item) => item.recipeItemId) },
                foodItem: { groupId: ctx.groupId, shoppingIgnore: false },
              },
              select: { id: true, quantityPerServing: true },
            },
          },
        },
      },
    })
    const byId = new Map(meals.map((meal) => [meal.id, meal]))
    const rows = pairs.map((pair) => {
      const meal = byId.get(pair.mealId)
      const ingredient = meal?.recipe.recipeItems.find(
        (item) => item.id === pair.recipeItemId,
      )
      if (!meal || !ingredient)
        throw new TRPCError({
          code: "NOT_FOUND",
          message:
            "An ingredient is no longer on the shopping list for this meal. Refresh the list.",
        })
      return {
        ...pair,
        groupId: ctx.groupId,
        quantity: ingredient.quantityPerServing * meal.servings,
      }
    })
    await tx.boughtFoodItem.createMany({ data: rows, skipDuplicates: true })
    return tx.boughtFoodItem.findMany({
      where: { groupId: ctx.groupId, OR: pairs },
    })
  })
  await notifyShoppingChanged(ctx.groupId)
  return result
}

export const listRouter = createTRPCRouter({
  getShoppingList: protectedProcedure
    .input(shoppingRangeInput)
    .query(({ ctx, input }) => readShoppingList(ctx, input)),
  getRecipeChanges: protectedProcedure.subscription(async function* ({
    ctx,
    signal,
  }) {
    yield* changes(ctx, signal, true)
  }),
  getShoppingChanges: protectedProcedure.subscription(async function* ({
    ctx,
    signal,
  }) {
    yield* changes(ctx, signal)
  }),
  getItemsLeftToBuy: protectedProcedure
    .input(shoppingRangeInput)
    .query(
      async ({ ctx, input }) => (await readShoppingList(ctx, input)).itemsToBuy,
    ),
  getRecentlyBoughtItems: protectedProcedure.query(
    async ({ ctx }) => (await readShoppingList(ctx)).recentlyBought,
  ),
  getCustomListItems: protectedProcedure.query(
    async ({ ctx }) => (await readShoppingList(ctx)).customItems,
  ),

  getDynamicItemsLeftToBuy: protectedProcedure.subscription(async function* ({
    ctx,
    signal,
  }) {
    yield (await readShoppingList(ctx)).itemsToBuy
    for await (const _event of changes(ctx, signal))
      yield (await readShoppingList(ctx)).itemsToBuy
  }),
  getDynamicRecentlyBoughtItems: protectedProcedure.subscription(
    async function* ({ ctx, signal }) {
      yield (await readShoppingList(ctx)).recentlyBought
      for await (const _event of changes(ctx, signal))
        yield (await readShoppingList(ctx)).recentlyBought
    },
  ),
  getDynamicCustomListItems: protectedProcedure.subscription(async function* ({
    ctx,
    signal,
  }) {
    yield (await readShoppingList(ctx)).customItems
    for await (const _event of changes(ctx, signal))
      yield (await readShoppingList(ctx)).customItems
  }),

  addBoughtItem: protectedProcedure
    .input(zAddBoughtItem)
    .mutation(
      async ({ ctx, input }) => (await purchaseItems(ctx, [input]))[0]!,
    ),
  addBoughtItems: protectedProcedure
    .input(z.object({ items: z.array(zAddBoughtItem).min(1).max(200) }))
    .mutation(({ ctx, input }) => purchaseItems(ctx, input.items)),
  removeBoughtItem: protectedProcedure
    .input(zObjId)
    .mutation(async ({ ctx, input }) => {
      await ctx.db.boughtFoodItem.deleteMany({
        where: { id: input.id, groupId: ctx.groupId },
      })
      await notifyShoppingChanged(ctx.groupId)
    }),

  upsertCustomListItem: protectedProcedure
    .input(zUpsertCustomListItem)
    .mutation(async ({ ctx, input }) => {
      if (input.categoryId)
        await ctx.db.category.findUniqueOrThrow({
          where: { id: input.categoryId, groupId: ctx.groupId },
        })
      const { id, ...data } = input
      const item = id
        ? await ctx.db.customListItem.update({
            where: { id, groupId: ctx.groupId, mealId: null },
            data,
          })
        : await ctx.db.customListItem.create({
            data: { ...data, groupId: ctx.groupId },
          })
      await notifyShoppingChanged(ctx.groupId)
      return item
    }),
  deleteCustomListItem: protectedProcedure
    .input(zObjId)
    .mutation(async ({ ctx, input }) => {
      await ctx.db.customListItem.deleteMany({
        where: { id: input.id, groupId: ctx.groupId, mealId: null },
      })
      await notifyShoppingChanged(ctx.groupId)
    }),
  checkCustomListItem: protectedProcedure
    .input(zObjId)
    .mutation(async ({ ctx, input }) => {
      // Repeating a check must not move an old purchase into the recent window.
      await ctx.db.customListItem.updateMany({
        where: { id: input.id, groupId: ctx.groupId, boughtAt: null },
        data: { boughtAt: new Date() },
      })
      await notifyShoppingChanged(ctx.groupId)
      return ctx.db.customListItem.findUniqueOrThrow({
        where: { id: input.id, groupId: ctx.groupId },
      })
    }),
  unCheckCustomListItem: protectedProcedure
    .input(zObjId)
    .mutation(async ({ ctx, input }) => {
      const item = await serializable(ctx.db, async (tx) => {
        const where = { id: input.id, groupId: ctx.groupId }
        const old = await tx.customListItem.findUniqueOrThrow({
          where,
          include: { meal: { select: { servings: true } } },
        })
        return tx.customListItem.update({
          where,
          data: {
            boughtAt: null,
            quantity:
              old.meal && old.quantityPerServing !== null
                ? old.quantityPerServing * old.meal.servings
                : old.quantity,
          },
        })
      })
      await notifyShoppingChanged(ctx.groupId)
      return item
    }),
})

export type ItemsToBuy = Awaited<
  ReturnType<typeof readShoppingList>
>["itemsToBuy"]
export type RecentlyBougtItems = Awaited<
  ReturnType<typeof readShoppingList>
>["recentlyBought"]
export type CustomListItems = Awaited<
  ReturnType<typeof readShoppingList>
>["customItems"]
