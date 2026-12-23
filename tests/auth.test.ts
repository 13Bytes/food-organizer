import { beforeEach, describe, expect, it, vi } from "vitest";
import type { createTRPCContext } from "~/server/api/trpc";

const { updateUserMetadata } = vi.hoisted(() => ({ updateUserMetadata: vi.fn().mockResolvedValue({}) }));
vi.mock("~/server/db", () => ({ db: {} }));
vi.mock("@clerk/nextjs/server", () => ({ auth: vi.fn(), clerkClient: vi.fn().mockResolvedValue({ users: { updateUserMetadata } }) }));
vi.mock("~/server/redis", () => ({ redisShoppingChanges: { publish: vi.fn().mockResolvedValue(undefined) } }));

import { categoryRouter } from "~/server/api/routers/categoryRouter";
import { groupRouter } from "~/server/api/routers/groupRouter";
import { recipesRouter } from "~/server/api/routers/recipeRouter";
import { foodItemRouter } from "~/server/api/routers/foodItemRouter";
import { listRouter } from "~/server/api/routers/listRouter";

const groupA = "caaaaaaaaaaaaaaaaaaaaaaaa";
const groupB = "cbbbbbbbbbbbbbbbbbbbbbbbb";
const itemId = "ciiiiiiiiiiiiiiiiiiiiiiii";
const mealId = "cmmmmmmmmmmmmmmmmmmmmmmmm";
const userId = "user_test";

function context(db: Record<string, unknown>, claim: string | null = groupB, authenticated = true) {
  return {
    db,
    auth: { userId: authenticated ? userId : null, sessionClaims: { metadata: { groupId: claim } } },
    headers: new Headers(),
  } as unknown as Awaited<ReturnType<typeof createTRPCContext>>;
}
function member(groupId: string | null = groupA) {
  return { findUnique: vi.fn().mockResolvedValue({ groupId, group: groupId ? { timeZone: "UTC" } : null }) };
}

beforeEach(() => { updateUserMetadata.mockResolvedValue({}); });

describe("database household authorization", () => {
  it("rejects unauthenticated requests before reading data", async () => {
    const user = member();
    const caller = categoryRouter.createCaller(context({ user }, null, false));
    await expect(caller.getAll()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(user.findUnique).not.toHaveBeenCalled();
  });

  it("rejects a stale claim after the member has left", async () => {
    const findMany = vi.fn();
    const caller = categoryRouter.createCaller(context({ user: member(null), category: { findMany } }));
    await expect(caller.getAll()).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(findMany).not.toHaveBeenCalled();
  });

  it.each([groupB, null])("uses current DB membership even with claim %s", async claim => {
    const findMany = vi.fn().mockResolvedValue([]);
    const caller = categoryRouter.createCaller(context({ user: member(), category: { findMany } }, claim));
    await caller.getAll();
    expect(findMany).toHaveBeenCalledWith({ where: { groupId: groupA }, orderBy: { name: "asc" } });
  });

  it("scopes category deletion to the caller's household", async () => {
    const remove = vi.fn().mockRejectedValue(new Error("Not found"));
    const caller = categoryRouter.createCaller(context({ user: member(), category: { delete: remove } }));
    await expect(caller.deleteCategory({ categoryId: itemId })).rejects.toThrow("Not found");
    expect(remove).toHaveBeenCalledWith({ where: { id: itemId, groupId: groupA } });
  });

  it("blocks reading or updating a different household before accessing it", async () => {
    const update = vi.fn();
    const findUniqueOrThrow = vi.fn();
    const caller = groupRouter.createCaller(context({ user: member(), group: { update, findUniqueOrThrow } }));
    await expect(caller.get(groupB)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(caller.upsertGroup({ id: groupB, name: "Foreign group" })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(update).not.toHaveBeenCalled();
    expect(findUniqueOrThrow).not.toHaveBeenCalled();
  });

  it("validates a category before creating or editing an ingredient", async () => {
    const create = vi.fn();
    const findUniqueOrThrow = vi.fn().mockRejectedValue(new Error("Not found"));
    const caller = foodItemRouter.createCaller(context({ user: member(), foodItem: { create }, category: { findUniqueOrThrow } }));
    await expect(caller.createFoodItem({ name: "Milk", unit: "L", multiples: 1, categoryId: itemId })).rejects.toThrow("Not found");
    expect(create).not.toHaveBeenCalled();
    expect(findUniqueOrThrow).toHaveBeenCalledWith({ where: { id: itemId, groupId: groupA } });
  });

  it("requires a purchased ingredient to belong to the specified meal and be included in shopping", async () => {
    const createMany = vi.fn();
    const findMany = vi.fn().mockResolvedValue([]);
    const tx = { meal: { findMany }, boughtFoodItem: { createMany } };
    const caller = listRouter.createCaller(context({ user: member(), $transaction: vi.fn(async callback => callback(tx)) }));
    await expect(caller.addBoughtItem({ recipeItemId: itemId, mealId })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(createMany).not.toHaveBeenCalled();
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: { in: [mealId] }, recipe: { groupId: groupA } },
      select: expect.objectContaining({ recipe: { select: { recipeItems: { where: { id: { in: [itemId] }, foodItem: { groupId: groupA, shoppingIgnore: false } }, select: { id: true, quantityPerServing: true } } } } }),
    }));
  });

  it("connects new recipe ingredients only from the current household", async () => {
    const create = vi.fn().mockResolvedValue({ id: itemId });
    const caller = recipesRouter.createCaller(context({ user: member(), recipe: { create } }));
    await caller.createRecipe({ name: "Dinner", description: "", instructions: "", servings: 2, totalTimeMin: 20, recipeItems: [{ foodItemId: itemId, quantity: 2, details: "" }] });
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ recipeItems: { create: [{ foodItem: { connect: { id: itemId, groupId: groupA } }, quantityPerServing: 1, details: "" }] } }) }));
  });

  it("scopes recipe comment connections and deletion", async () => {
    const create = vi.fn().mockResolvedValue({});
    const remove = vi.fn().mockResolvedValue({});
    const caller = recipesRouter.createCaller(context({ user: member(), recipeComment: { create, delete: remove } }));
    await caller.addComment({ recipeId: itemId, comment: "Nice" });
    await caller.deleteComment({ commentId: itemId });
    expect(create).toHaveBeenCalledWith({ data: { recipe: { connect: { id: itemId, groupId: groupA } }, user: { connect: { id: userId } }, comment: "Nice" } });
    expect(remove).toHaveBeenCalledWith({ where: { id: itemId, userId, recipe: { groupId: groupA } } });
  });

  it("revokes invitations only in the current household", async () => {
    const deleteMany = vi.fn().mockResolvedValue({ count: 0 });
    const caller = groupRouter.createCaller(context({ user: member(), groupInviteCode: { deleteMany } }));
    const code = "550e8400-e29b-41d4-a716-446655440000";
    await caller.revokeCode({ code });
    expect(deleteMany).toHaveBeenCalledWith({ where: { code, groupId: groupA } });
  });
});

describe("recoverable membership synchronization", () => {
  it("commits leaving before contacting Clerk and reports sync failure", async () => {
    const update = vi.fn().mockResolvedValue({ groupId: null });
    updateUserMetadata.mockImplementation(async () => { expect(update).toHaveBeenCalledOnce(); throw new Error("Clerk unavailable"); });
    const caller = groupRouter.createCaller(context({ user: { ...member(), update } }));
    await expect(caller.leaveGroup()).resolves.toEqual({ groupId: null, metadataSynced: false });
    expect(update).toHaveBeenCalledWith({ where: { id: userId, groupId: groupA }, data: { groupId: null } });
  });

  it("can repair stale metadata without existing DB membership", async () => {
    const caller = groupRouter.createCaller(context({ user: member(null) }));
    await expect(caller.syncMembership()).resolves.toEqual({ groupId: null, metadataSynced: true });
    expect(updateUserMetadata).toHaveBeenCalledWith(userId, { publicMetadata: { groupId: null } });
  });

  it("rejects creation for an existing member even with missing claims", async () => {
    const transaction = vi.fn();
    const caller = groupRouter.createCaller(context({ user: member(), $transaction: transaction }, null));
    await expect(caller.upsertGroup({ name: "Another household" })).rejects.toMatchObject({ code: "CONFLICT" });
    expect(transaction).not.toHaveBeenCalled();
  });
});
