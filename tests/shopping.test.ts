import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { createTRPCContext } from "~/server/api/trpc";

const { publish, subscribe } = vi.hoisted(() => ({ publish: vi.fn().mockResolvedValue(undefined), subscribe: vi.fn() }));
vi.mock("~/server/db", () => ({ db: {} }));
vi.mock("@clerk/nextjs/server", () => ({ auth: vi.fn() }));
vi.mock("~/server/redis", () => ({ redisShoppingChanges: { publish, subscribe } }));
import { readShoppingList, shoppingRange } from "~/server/services/shopping";
import { listRouter } from "~/server/api/routers/listRouter";

const groupId = "caaaaaaaaaaaaaaaaaaaaaaaa";
const mealId = "cmmmmmmmmmmmmmmmmmmmmmmmm";
const itemId = "ciiiiiiiiiiiiiiiiiiiiiiii";
const itemId2 = "cjjjjjjjjjjjjjjjjjjjjjjjj";
function database(tx: Record<string, unknown>) {
  return { ...tx, $transaction: vi.fn(async callback => callback(tx)) } as unknown as PrismaClient;
}
function context(tx: Record<string, unknown>) {
  return { db: database({ user: { findUnique: vi.fn().mockResolvedValue({ groupId, group: { timeZone: "UTC" } }) }, ...tx }), auth: { userId: "user_test" }, headers: new Headers() } as unknown as Awaited<ReturnType<typeof createTRPCContext>>;
}
beforeEach(() => { publish.mockResolvedValue(undefined); });

describe("coherent shopping reads", () => {
  it("uses recipe row identity so one purchased row doesn't hide another row of the same ingredient", async () => {
    const rows = [itemId, itemId2].map(id => ({ id, quantityPerServing: 2, foodItemId: "same-food", foodItem: { name: "Milk" } }));
    const meal = { id: mealId, servings: 3, datetime: new Date(), recipe: { name: "Breakfast", recipeItems: rows }, boughtItems: [{ recipeItemId: itemId }] };
    const tx = {
      meal: { findMany: vi.fn().mockResolvedValue([meal]) },
      boughtFoodItem: { findMany: vi.fn().mockResolvedValue([{ quantity: 9, recipeItem: { quantityPerServing: 100 }, meal: { servings: 100 } }]) },
      customListItem: { findMany: vi.fn().mockResolvedValue([]) },
    };
    const result = await readShoppingList({ db: database(tx), groupId, groupTimeZone: "UTC" });
    expect(result.itemsToBuy).toHaveLength(1);
    expect(result.itemsToBuy[0]).toMatchObject({ id: itemId2, quantity: 6 });
    expect(result.recentlyBought[0]?.quantity).toBe(9);
    expect(tx.meal.findMany).toHaveBeenCalledOnce();
    expect(tx.boughtFoodItem.findMany).toHaveBeenCalledOnce();
    expect(tx.customListItem.findMany).toHaveBeenCalledOnce();
    expect(publish).not.toHaveBeenCalled();
  });
  it("defaults to seven household calendar days and rejects nonexistent dates", () => {
    const range = shoppingRange("America/Vancouver", undefined, new Date("2026-03-08T10:00:00Z"));
    expect(range.startDate).toBe("2026-03-08");
    expect(range.days).toBe(7);
    expect(range.start.toISOString()).toBe("2026-03-08T08:00:00.000Z");
    expect(range.end.toISOString()).toBe("2026-03-15T07:00:00.000Z");
    expect(() => shoppingRange("UTC", { startDate: "2026-02-30" })).toThrow("Choose a valid date range");
  });
});

describe("batch purchases", () => {
  it("deduplicates input, records quantities at purchase, and publishes once after commit", async () => {
    const tx = {
      meal: { findMany: vi.fn().mockResolvedValue([{ id: mealId, servings: 3, recipe: { recipeItems: [{ id: itemId, quantityPerServing: 2 }] } }]) },
      boughtFoodItem: { createMany: vi.fn().mockResolvedValue({ count: 1 }), findMany: vi.fn().mockResolvedValue([{ id: "purchase", quantity: 6 }]) },
    };
    const caller = listRouter.createCaller(context(tx));
    await caller.addBoughtItems({ items: [{ mealId, recipeItemId: itemId }, { mealId, recipeItemId: itemId }] });
    expect(tx.boughtFoodItem.createMany).toHaveBeenCalledWith({ data: [{ mealId, recipeItemId: itemId, groupId, quantity: 6 }], skipDuplicates: true });
    expect(publish).toHaveBeenCalledOnce();
    expect(publish).toHaveBeenCalledWith({ identifier: groupId, value: { changedAt: expect.any(Number) } });
  });
  it("validates every pair before writing anything", async () => {
    const createMany = vi.fn();
    const tx = { meal: { findMany: vi.fn().mockResolvedValue([{ id: mealId, servings: 2, recipe: { recipeItems: [{ id: itemId, quantityPerServing: 1 }] } }]) }, boughtFoodItem: { createMany } };
    await expect(listRouter.createCaller(context(tx)).addBoughtItems({ items: [{ mealId, recipeItemId: itemId }, { mealId, recipeItemId: itemId2 }] })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(createMany).not.toHaveBeenCalled();
    expect(publish).not.toHaveBeenCalled();
  });
});

describe("subscription membership", () => {
  it("stops delivering changes as soon as membership no longer matches", async () => {
    subscribe.mockImplementation(async function* () { yield { changedAt: 1 }; yield { changedAt: 2 }; });
    const findUnique = vi.fn().mockResolvedValueOnce({ groupId, group: { timeZone: "UTC" } }).mockResolvedValueOnce({ groupId }).mockResolvedValueOnce({ groupId: null });
    const caller = listRouter.createCaller(context({ user: { findUnique },groupMembership:{findUnique} }));
    const stream = await caller.getShoppingChanges();
    const iterator = stream[Symbol.asyncIterator]();
    await expect(iterator.next()).resolves.toMatchObject({ value: { changedAt: 1 } });
    await expect(iterator.next()).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(subscribe).toHaveBeenCalledWith(expect.objectContaining({ identifier: groupId }));
  });
});
