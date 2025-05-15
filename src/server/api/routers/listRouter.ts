import { z } from "zod";

import type { FoodItem } from "@prisma/client";
import { IterableEventEmitter } from "~/app/_utils/helper";
import {
  createTRPCRouter,
  protectedProcedure,
} from "~/server/api/trpc";
import { redis } from "~/server/redis";
import { zId, zObjId, type zIdType } from "~/types/generalZod";
import { zAddBoughtItem, zUpsertCustomListItem } from "~/types/validators";
import type { Overwrite, Simplify } from "node_modules/@trpc/server/dist/unstable-core-do-not-import/types";
import type { inferProcedureBuilderResolverOptions } from "@trpc/server";
import { check } from "prettier";

export const itemEE = new IterableEventEmitter<{
  getItemsLeftToBuy: [groupId: zIdType, data: ItemsToBuy],
  getRecentlyBought: [groupId: zIdType, data: RecentlyBougtItems],
  getCustomListItems: [groupId: zIdType, data: CustomListItems],
}>();

export const listRouter = createTRPCRouter({
  getItemsLeftToBuy: protectedProcedure
    .query(async (opts) => await updateItemsLeftToBuy(opts)),


  getDynamicItemsLeftToBuy: protectedProcedure
    .subscription(async function* (opts) {
      const { ctx, signal } = opts;
      const staticData = await updateItemsLeftToBuy(opts);
      yield staticData;

      for await (const [groupId, data] of itemEE.toIterable('getItemsLeftToBuy', {
        signal: signal,
      })) {
        if (groupId === ctx.groupId!) {
          yield data;
        }
      }
    }),


  addBoughtItem: protectedProcedure
    .input(zAddBoughtItem)
    .mutation(async (opts) => {
      const { ctx, input } = opts
      const item = await ctx.db.boughtFoodItem.create({
        data: {
          recipeItemId: input.recipeItemId,
          mealId: input.mealId,
          groupId: ctx.groupId!,
        }
      });
      await Promise.all([
        updateItemsLeftToBuy(opts),
        updateRecentlyBoughtItems(opts)
      ])
      return item;
    }),


  getRecentlyBoughtItems: protectedProcedure
    .query(async (opts) => {
      return await updateRecentlyBoughtItems(opts)
    }),


  getDynamicRecentlyBoughtItems: protectedProcedure
    .subscription(async function* (opts) {
      const { ctx, signal } = opts;
      const staticData = await updateRecentlyBoughtItems(opts);
      yield staticData;

      for await (const [groupId, data] of itemEE.toIterable('getRecentlyBought', {
        signal: signal,
      })) {
        if (groupId === ctx.groupId!) {
          yield data;
        }
      }
    }),


  removeBoughtItem: protectedProcedure
    .input(zObjId)
    .mutation(async (opts) => {
      const { ctx, input } = opts
      await ctx.db.boughtFoodItem.delete({
        where: {
          id: input.id,
          groupId: ctx.groupId
        }
      });
      await Promise.all([
        updateItemsLeftToBuy(opts),
        updateRecentlyBoughtItems(opts)
      ])
    }),


  upsertCustomListItem: protectedProcedure
    .input(zUpsertCustomListItem)
    .mutation(async (opts) => {
      const { ctx, input } = opts
      if (!!input.id) {
        await ctx.db.customListItem.update({
          where: {
            id: input.id,
            groupId: ctx.groupId!,
          },
          data: {
            ...input
          }
        })
      }
      await ctx.db.customListItem.create({
        data: {
          name: input.name,
          details: input.details,
          quantity: input.quantity,
          unit: input.unit,
          groupId: ctx.groupId!,
        }
      })
      await updateCustomListItems(opts)
    }),


  checkCustomListItem: protectedProcedure
    .input(zObjId)
    .mutation(async (opts) => {
      const { ctx, input } = opts
      const item = await ctx.db.customListItem.update({
        where: {
          id: input.id,
          groupId: ctx.groupId!
        },
        data: {
          boughtAt: new Date()
        }
      });
      await updateCustomListItems(opts)
      return item;
    }),


  unCheckCustomListItem: protectedProcedure
    .input(zObjId)
    .mutation(async (opts) => {
      const { ctx, input } = opts
      const item = await ctx.db.customListItem.update({
        where: {
          id: input.id,
          groupId: ctx.groupId!
        },
        data: {
          boughtAt: null
        }
      });
      await updateCustomListItems(opts)
      return item;
    }),


  getDynamicCustomListItems: protectedProcedure
    .subscription(async function* (opts) {
      const { ctx, signal } = opts;
      const staticData = await updateCustomListItems(opts);
      yield staticData;

      for await (const [groupId, data] of itemEE.toIterable('getCustomListItems', {
        signal: signal,
      })) {
        if (groupId === ctx.groupId!) {
          yield data;
        }
      }
    }),
});


const updateItemsLeftToBuy = async (opts: inferProcedureBuilderResolverOptions<typeof protectedProcedure>) => {
  const { ctx } = opts;
  const data = await ctx.db.$transaction(async (tx) => {
    const requiredMeals = await tx.meal.findMany({
      where: {
        recipe: { groupId: ctx.groupId },
        datetime: {
          gte: new Date(new Date().setHours(0, 0, 0, 0)),
          lte: new Date(new Date().setDate(new Date().getDate() + 21)),
        },
      },
      include: {
        recipe: {
          include:
          {
            recipeItems: {
              select: {
                foodItem: true, foodItemId: true, id: true, quantityPerServing: true, details: true
              },
              where: {
                foodItem: { shoppingIgnore: false }
              }
            },
          },
          omit: {
            instructions: true,
            totalTimeMin: true,
            groupId: true,
            image: true,
            description: true,
          }
        }
      },
    })

    const itemsLeftToBuy = await Promise.all(
      requiredMeals.map(async (meal) => {
        const requiredItems = meal.recipe.recipeItems;
        const allBoughtItems = await tx.boughtFoodItem.findMany({
          where: {
            mealId: meal.id,
            groupId: ctx.groupId,
            recipeItem: { foodItemId: { in: requiredItems.map(item => item.foodItemId) } }
          },
          include: {
            recipeItem: {
              include: {
                foodItem: true
              }
            }
          }
        });
        const allBoughtItemIds = allBoughtItems.map((item) => item.recipeItem.foodItemId);
        const itemsLeftToBuyWithoutQuantity = requiredItems.filter((reqItem) => !allBoughtItemIds.includes(reqItem.foodItemId))
        const itemsLeftToBuy = itemsLeftToBuyWithoutQuantity.map((item) => ({
          ...item,
          quantity: item.quantityPerServing * meal.servings,
          mealId: meal.id,
          meal: meal.recipe.name,
          requiredAt: meal.datetime,
        }))
        return itemsLeftToBuy
      })
    );
    const flattenedItems = itemsLeftToBuy.reduce(function (acc, item) {
      return acc.concat(item);
    }, []);
    return flattenedItems
  })
  // await redis.publish('getItemsLeftToBuy', JSON.stringify({ groupId: ctx.groupId!, data }));
  itemEE.emit('getItemsLeftToBuy', ctx.groupId!, data);
  return data
}
export type ItemsToBuy = Awaited<ReturnType<typeof updateItemsLeftToBuy>>;



const updateRecentlyBoughtItems = async (opts: inferProcedureBuilderResolverOptions<typeof protectedProcedure>) => {
  const { ctx } = opts;
  const boughtItems = await ctx.db.boughtFoodItem.findMany({
    where: {
      groupId: ctx.groupId,
      createdAt: {
        gte: new Date(new Date().setDate(new Date().getDate() - 1))
      }
    },
    include: {
      recipeItem: {
        include: {
          foodItem: true,
        }
      },
      meal: {
        include: {
          recipe: { select: { name: true, id: true, servings: true } }
        }
      }
    },
    orderBy: {
      createdAt: 'desc'
    }
  });
  const data = boughtItems.map(item => ({
    ...item,
    quantity: item.recipeItem.quantityPerServing * item.meal.servings,
  }));

  itemEE.emit('getRecentlyBought', ctx.groupId!, data);
  return data
}
export type RecentlyBougtItems = Awaited<ReturnType<typeof updateRecentlyBoughtItems>>;

const updateCustomListItems = async (opts: inferProcedureBuilderResolverOptions<typeof protectedProcedure>) => {
  const { ctx } = opts;
  const data = await ctx.db.customListItem.findMany({
    where: {
      OR: [
        {
          groupId: ctx.groupId!,
          boughtAt: {
            gte: new Date(new Date().setDate(new Date().getDate() - 1)),
          },
        },
        {
          groupId: ctx.groupId!,
          boughtAt: null
        }
      ]
    },
    include: {}
  });
  itemEE.emit('getCustomListItems', ctx.groupId!, data);
  return data;
}
export type CustomListItems = Awaited<ReturnType<typeof updateCustomListItems>>;

