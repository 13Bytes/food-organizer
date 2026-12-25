import { beforeEach, describe, expect, it, vi } from "vitest";
import type { createTRPCContext } from "~/server/api/trpc";

const { publish } = vi.hoisted(() => ({ publish: vi.fn().mockResolvedValue(undefined) }));
vi.mock("~/server/db", () => ({ db: {} }));
vi.mock("@clerk/nextjs/server", () => ({ auth: vi.fn() }));
vi.mock("~/server/redis", () => ({ redisShoppingChanges: { publish } }));
import { recipesRouter } from "~/server/api/routers/recipeRouter";
import { mealRouter } from "~/server/api/routers/mealRouter";
import { foodItemRouter } from "~/server/api/routers/foodItemRouter";
import { listRouter } from "~/server/api/routers/listRouter";

const groupId = "caaaaaaaaaaaaaaaaaaaaaaaa";
const recipeId = "crrrrrrrrrrrrrrrrrrrrrrrr";
const itemId = "ciiiiiiiiiiiiiiiiiiiiiiii";
const foodId = "cffffffffffffffffffffffff";
const otherFoodId = "cgggggggggggggggggggggggg";
const mealId = "cmmmmmmmmmmmmmmmmmmmmmmmm";
function context(tx: Record<string, unknown>) {
  return {
    db: { ...tx, user: { findUnique: vi.fn().mockResolvedValue({ groupId, group: { timeZone: "UTC" } }) }, $transaction: vi.fn(async callback => callback(tx)) },
    auth: { userId: "user_test" }, headers: new Headers(),
  } as unknown as Awaited<ReturnType<typeof createTRPCContext>>;
}
function recipeDatabase(purchased = true) {
  return {
    recipe: {
      findUniqueOrThrow: vi.fn().mockResolvedValue({ id: recipeId, recipeItems: [{ id: itemId, foodItemId: foodId, details: "", quantityPerServing: 1, _count: { listItems: purchased ? 1 : 0 } }] }),
      update: vi.fn().mockResolvedValue({ id: recipeId,shares:[] }),
    },
    foodItem: { count: vi.fn().mockResolvedValue(1) },
    recipeFoodItem: { update: vi.fn().mockResolvedValue({}), deleteMany: vi.fn(), create: vi.fn() },
  };
}
const recipeInput = { id: recipeId, name: "Pasta", description: "", instructions: "", servings: 2, totalTimeMin: 20, recipeItems: [{ id: itemId, foodItemId: foodId, quantity: 4, details: "" }] };
beforeEach(() => { publish.mockResolvedValue(undefined); });

describe("recipe purchase preservation", () => {
  it("updates an existing row without deleting or recreating its purchase history", async () => {
    const tx = recipeDatabase();
    await recipesRouter.createCaller(context(tx)).updateRecipe(recipeInput);
    expect(tx.recipeFoodItem.deleteMany).not.toHaveBeenCalled();
    expect(tx.recipeFoodItem.create).not.toHaveBeenCalled();
    expect(tx.recipeFoodItem.update).toHaveBeenCalledWith({ where: { id: itemId, recipeId, recipe: { groupId } }, data: { foodItem: { connect: { id: foodId, groupId } }, quantityPerServing: 2, details: "" } });
    expect(publish).toHaveBeenCalledWith(expect.objectContaining({identifier:groupId}));
    expect(publish).toHaveBeenCalledWith(expect.objectContaining({identifier:"recipes:"+groupId}));
  });
  it("preserves IDs for older forms which omit ingredient row IDs", async () => {
    const tx = recipeDatabase();
    await recipesRouter.createCaller(context(tx)).updateRecipe({ ...recipeInput, recipeItems: [{ foodItemId: foodId, quantity: 4, details: "" }] });
    expect(tx.recipeFoodItem.create).not.toHaveBeenCalled();
    expect(tx.recipeFoodItem.update).toHaveBeenCalledOnce();
  });
  it.each([{ recipeItems: [] }, { recipeItems: [{ id: itemId, foodItemId: otherFoodId, quantity: 4, details: "" }] }])("rejects deleting or replacing purchased ingredients before mutation", async ({ recipeItems }) => {
    const tx = recipeDatabase();
    await expect(recipesRouter.createCaller(context(tx)).updateRecipe({ ...recipeInput, recipeItems })).rejects.toMatchObject({ code: "CONFLICT" });
    expect(tx.recipeFoodItem.update).not.toHaveBeenCalled();
    expect(tx.recipeFoodItem.deleteMany).not.toHaveBeenCalled();
    expect(publish).not.toHaveBeenCalled();
  });
  it("rejects duplicate row IDs and foreign food IDs without partial edits", async () => {
    const tx = recipeDatabase(false);
    const caller = recipesRouter.createCaller(context(tx));
    await expect(caller.updateRecipe({ ...recipeInput, recipeItems: [...recipeInput.recipeItems, ...recipeInput.recipeItems] })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    tx.foodItem.count.mockResolvedValue(0);
    await expect(caller.updateRecipe(recipeInput)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(tx.recipeFoodItem.update).not.toHaveBeenCalled();
    expect(tx.recipeFoodItem.deleteMany).not.toHaveBeenCalled();
  });
});

describe("safe destructive actions", () => {
  it("rejects deleting an ingredient referenced by recipes", async () => {
    const remove = vi.fn();
    const tx = { foodItem: { findUniqueOrThrow: vi.fn().mockResolvedValue({ _count: { recipeItems: 1 } }), delete: remove } };
    await expect(foodItemRouter.createCaller(context(tx)).deleteFoodItem({ id: foodId })).rejects.toMatchObject({ code: "CONFLICT" });
    expect(remove).not.toHaveBeenCalled();
  });
  it("rejects deleting a meal with purchases", async () => {
    const remove = vi.fn();
    const tx = { meal: { findUniqueOrThrow: vi.fn().mockResolvedValue({ _count: { boughtItems: 1 } }), delete: remove } };
    await expect(mealRouter.createCaller(context(tx)).deleteMeal({ id: mealId })).rejects.toMatchObject({ code: "CONFLICT" });
    expect(remove).not.toHaveBeenCalled();
  });
  it("rejects replacing a purchased meal's recipe", async () => {
    const update = vi.fn();
    const tx = {groupMembership:{findUniqueOrThrow:vi.fn()}, recipe: { findUniqueOrThrow: vi.fn().mockResolvedValue({}) }, meal: { findUniqueOrThrow: vi.fn().mockResolvedValue({ recipeId: otherFoodId, _count: { boughtItems: 1 } }), update } };
    await expect(mealRouter.createCaller(context(tx)).upsertMeal({ id: mealId, recipeId, datetime: new Date(), servings: 2 })).rejects.toMatchObject({ code: "CONFLICT" });
    expect(update).not.toHaveBeenCalled();
  });
});

describe("custom shopping items", () => {
  it("edits a custom item once and preserves its selected category", async () => {
    const update = vi.fn().mockResolvedValue({ id: itemId });
    const create = vi.fn();
    const category = { findUniqueOrThrow: vi.fn().mockResolvedValue({}) };
    const caller = listRouter.createCaller(context({ category, customListItem: { update, create } }));
    await caller.upsertCustomListItem({ id: itemId, name: "Milk", categoryId: foodId });
    expect(create).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith({ where: { id: itemId, groupId,mealId:null }, data: { name: "Milk", categoryId: foodId } });
  });
  it("creates a custom item with the requested category", async () => {
    const create = vi.fn().mockResolvedValue({ id: itemId });
    const caller = listRouter.createCaller(context({ category: { findUniqueOrThrow: vi.fn().mockResolvedValue({}) }, customListItem: { create } }));
    await caller.upsertCustomListItem({ name: "Milk", categoryId: foodId });
    expect(create).toHaveBeenCalledWith({ data: { name: "Milk", categoryId: foodId, groupId } });
  });
  it("does not report a failed save when notification delivery fails", async () => {
    publish.mockRejectedValue(new Error("Redis disconnected"));
    const create = vi.fn().mockResolvedValue({ id: itemId });
    await expect(listRouter.createCaller(context({ customListItem: { create } })).upsertCustomListItem({ name: "Milk" })).resolves.toEqual({ id: itemId });
    expect(create).toHaveBeenCalledOnce();
  });
});
