import type { PrismaClient } from "@prisma/client";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { dateKeyInZone, dateRangeForDays } from "~/lib/dates";
import { redisShoppingChanges } from "~/server/redis";

export const shoppingRangeInput = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  days: z.number().int().min(1).max(21).optional(),
}).optional();
export type ShoppingRange = z.infer<typeof shoppingRangeInput>;
export type ShoppingContext = { db: PrismaClient; groupId: string; groupTimeZone: string };

export function shoppingRange(timeZone: string, input?: ShoppingRange, now = new Date()) {
  const startDate = input?.startDate ?? dateKeyInZone(now, timeZone);
  const days = input?.days ?? 7;
  try {
    return { startDate, days, timeZone, ...dateRangeForDays(startDate, days, timeZone) };
  } catch {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Choose a valid date range." });
  }
}

/** Three set-based reads, in one transaction, independent of the number of meals. */
export async function readShoppingList(ctx: ShoppingContext, input?: ShoppingRange, now = new Date()) {
  const range = shoppingRange(ctx.groupTimeZone, input, now);
  const cutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const data = await ctx.db.$transaction(async tx => {
    const [meals, boughtItems, customItems] = await Promise.all([
      tx.meal.findMany({
        where: {groupId:ctx.groupId, recipe: { groupId: ctx.groupId }, datetime: { gte: range.start, lt: range.end } },
        include: {
          recipe: { select: { id: true, name: true, recipeItems: { where: { foodItem: { groupId: ctx.groupId, shoppingIgnore: false } }, include: { foodItem: { include: { category: true } } } } } },
          boughtItems: { where: { groupId: ctx.groupId }, select: { recipeItemId: true } },
        },
        orderBy: { datetime: "asc" },
      }),
      tx.boughtFoodItem.findMany({
        where: { groupId: ctx.groupId, OR: [{ createdAt: { gte: cutoff } }, { meal: { datetime: { gte: range.start, lt: range.end } } }], recipeItem: { recipe: { groupId: ctx.groupId } }, meal: {groupId:ctx.groupId, recipe: { groupId: ctx.groupId } } },
        include: { recipeItem: { include: { foodItem: true } }, meal: { include: { recipe: { select: { name: true, id: true, servings: true } } } } },
        orderBy: { createdAt: "desc" },
      }),
      tx.customListItem.findMany({ where: { groupId: ctx.groupId, OR: [{ boughtAt: null, OR:[{mealId:null},{meal:{groupId:ctx.groupId,datetime:{gte:range.start,lt:range.end}}}] }, { boughtAt: { gte: cutoff } },{meal:{groupId:ctx.groupId,datetime:{gte:range.start,lt:range.end}}}] }, include: { category: true }, orderBy: { createdAt: "asc" } }),
    ]);
    const itemsToBuy = meals.flatMap(meal => {
      const bought = new Set(meal.boughtItems.map(item => item.recipeItemId));
      return meal.recipe.recipeItems.filter(item => !bought.has(item.id)).map(item => ({
        ...item, quantity: item.quantityPerServing * meal.servings,
        mealId: meal.id, meal: meal.recipe.name, requiredAt: meal.datetime,
      }));
    });
    const recentlyBought = boughtItems.map(item => ({ ...item, quantity: item.quantity ?? item.recipeItem.quantityPerServing * item.meal.servings }));
    return { itemsToBuy, recentlyBought, customItems };
  });
  return { ...data, startDate: range.startDate, days: range.days, timeZone: range.timeZone };
}

/** Database commits succeed even if realtime delivery is temporarily unavailable. */
export async function notifyRecipesChanged(groupIds:string[]){
 await Promise.all([...new Set(groupIds)].map(id=>publishChange("recipes:"+id)))
}
export function notifyShoppingChanged(groupId:string){return publishChange(groupId)}
async function publishChange(groupId: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      redisShoppingChanges.publish({ identifier: groupId, value: { changedAt: Date.now() } }),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("Notification timeout")), 1000); }),
    ]);
  } catch {
    console.error("Shopping update saved; realtime notification unavailable.");
  } finally {
    if (timer) clearTimeout(timer);
  }
}
