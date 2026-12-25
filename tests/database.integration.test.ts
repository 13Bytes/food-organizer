import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { cpSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { PrismaClient } from "@prisma/client";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { createTRPCContext } from "~/server/api/trpc";
import type { AppRouter } from "~/server/api/root";

// No real Clerk, Redis, or default application database is ever loaded.
vi.mock("~/server/db", () => ({ db: {} }));
vi.mock("@clerk/nextjs/server", () => ({
  auth: vi.fn(),
  clerkClient: vi.fn().mockResolvedValue({ users: { updateUserMetadata: vi.fn().mockResolvedValue({}) } }),
}));
vi.mock("~/server/redis", () => ({ redisShoppingChanges: { publish: vi.fn().mockResolvedValue(undefined) } }));
const { blobDelete } = vi.hoisted(() => ({ blobDelete: vi.fn().mockRejectedValue(new Error("Integration tests must not contact Blob.")) }));
vi.mock("@vercel/blob", () => ({ del: blobDelete }));

const testUrl = process.env.TEST_DATABASE_URL;
const migrationName = "20260906000000_preserve_data_and_reminder_delivery";
const instructions = JSON.stringify({ blocks: [] });
const newId = () => `c${randomUUID().replaceAll("-", "")}`;

function validateTestDatabase(value: string) {
  let url: URL;
  try { url = new URL(value); } catch { throw new Error("TEST_DATABASE_URL must be a valid MySQL URL."); }
  if (url.protocol !== "mysql:" || !["localhost", "127.0.0.1", "[::1]", "mysql"].includes(url.hostname)
    || !/^\/[a-zA-Z0-9_]+_test$/.test(url.pathname)) {
    throw new Error("Integration tests require a local MySQL database with a name ending in _test.");
  }
  if (process.env.DATABASE_URL) {
    const app = new URL(process.env.DATABASE_URL);
    if (app.hostname === url.hostname && app.port === url.port && app.pathname === url.pathname) {
      throw new Error("TEST_DATABASE_URL must be distinct from the configured application database.");
    }
  }
  return value;
}

function migrate(databaseUrl: string, schemaPath = resolve("prisma/schema.prisma")) {
  // Argument arrays avoid shell interpolation; this child alone receives DATABASE_URL.
  execFileSync(process.execPath, [resolve("node_modules/prisma/build/index.js"), "migrate", "deploy", "--schema", schemaPath], {
    env: { ...process.env, DATABASE_URL: databaseUrl }, timeout: 120_000, stdio: "pipe",
  });
}

type LegacyFixture = Awaited<ReturnType<typeof seedLegacyDuplicates>>;
async function seedLegacyDuplicates(db: PrismaClient) {
  const groupId = newId(), userId = newId(), categoryA = `${newId()}a`, categoryB = `${categoryA}b`;
  const foodId = newId(), customId = newId(), recipeId = newId(), ingredientId = newId(), mealId = newId();
  const likeA = newId(), likeB = newId(), purchaseA = newId(), purchaseB = newId();
  const earlier = new Date("2026-01-01T00:00:00Z"), later = new Date("2026-01-02T00:00:00Z");
  // Parameterized SQL deliberately uses the legacy schema, before new columns exist.
  await db.$transaction(async tx => {
    await tx.$executeRaw`INSERT INTO \`Group\` (id, name, description) VALUES (${groupId}, 'Migration fixture', '')`;
    await tx.$executeRaw`INSERT INTO \`User\` (id, groupId, updatedAt) VALUES (${userId}, ${groupId}, ${earlier})`;
    await tx.$executeRaw`INSERT INTO Category (id, name, groupId) VALUES (${categoryA}, 'Produce', ${groupId}), (${categoryB}, 'Produce', ${groupId})`;
    await tx.$executeRaw`INSERT INTO FoodItem (id, name, unit, multiples, groupId, categoryId) VALUES (${foodId}, 'Carrot', 'g', 1, ${groupId}, ${categoryB})`;
    await tx.$executeRaw`INSERT INTO CustomListItem (id, name, groupId, categoryId) VALUES (${customId}, 'Bag', ${groupId}, ${categoryB})`;
    await tx.$executeRaw`INSERT INTO Recipe (id, name, description, instructions, totalTimeMin, servings, groupId) VALUES (${recipeId}, 'Soup', '', ${instructions}, 20, 2, ${groupId})`;
    await tx.$executeRaw`INSERT INTO RecipeFoodItem (id, quantityPerServing, recipeId, foodItemId) VALUES (${ingredientId}, 25, ${recipeId}, ${foodId})`;
    await tx.$executeRaw`INSERT INTO Meal (id, servings, datetime, recipeId) VALUES (${mealId}, 4, ${earlier}, ${recipeId})`;
    await tx.$executeRaw`INSERT INTO LikedRecipe (id, createdAt, recipeId, userId) VALUES (${likeA}, ${earlier}, ${recipeId}, ${userId}), (${likeB}, ${later}, ${recipeId}, ${userId})`;
    await tx.$executeRaw`INSERT INTO BoughtFoodItem (id, createdAt, recipeItemId, groupId, mealId) VALUES (${purchaseA}, ${earlier}, ${ingredientId}, ${groupId}, ${mealId}), (${purchaseB}, ${later}, ${ingredientId}, ${groupId}, ${mealId})`;
  });
  return { groupId, userId, categoryA, categoryB, foodId, customId, recipeId, ingredientId, mealId, likeA, purchaseA };
}

async function fixture(db: PrismaClient) {
  const group = await db.group.create({ data: { name: "Integration household", description: "", timeZone: "UTC" } });
  const user = await db.user.create({ data: { groupId: group.id, memberships:{create:{groupId:group.id}}, name: "Test member" } });
  const category = await db.category.create({ data: { name: "Produce", groupId: group.id } });
  const food = await db.foodItem.create({ data: { name: "Carrots", unit: "g", multiples: 1, groupId: group.id, categoryId: category.id } });
  const recipe = await db.recipe.create({ data: {
    createdById: user.id, name: "Carrot soup", description: "A test recipe", instructions, totalTimeMin: 20, servings: 2, groupId: group.id,
    recipeItems: { create: { foodItemId: food.id, quantityPerServing: 25, details: "diced" } },
  }, include: { recipeItems: true } });
  const meal = await db.meal.create({ data: { groupId:group.id,recipeId: recipe.id, servings: 4, datetime: new Date() } });
  const custom = await db.customListItem.create({ data: { name: "Paper bags", groupId: group.id, categoryId: category.id } });
  return { group, user, category, food, recipe, ingredient: recipe.recipeItems[0]!, meal, custom };
}

async function removeFixture(db: PrismaClient, groupId: string) {
  // Cleanup is scoped only to the synthetic household created by this test run.
  await db.$transaction(async tx => {
    await tx.recipe.deleteMany({ where: { groupId } });
    await tx.user.deleteMany({ where: { groupId } });
    await tx.group.deleteMany({ where: { id: groupId } });
  });
}

describe.skipIf(!testUrl)("MySQL integration (explicit TEST_DATABASE_URL required)", () => {
  let db: PrismaClient;
  let router: AppRouter;
  let a: Awaited<ReturnType<typeof fixture>>;
  let b: Awaited<ReturnType<typeof fixture>>;
  let legacy: LegacyFixture | undefined;

  const caller = (userId: string, claimedGroupId?: string, household?:string) => router.createCaller({
    db, headers: new Headers(household?{"x-household":household}:{}),
    auth: { userId, sessionClaims: { metadata: { groupId: claimedGroupId } } } as Awaited<ReturnType<typeof createTRPCContext>>["auth"],
  });
  const editRecipe = () => ({
    id: a.recipe.id, name: a.recipe.name, description: a.recipe.description, instructions, totalTimeMin: a.recipe.totalTimeMin, servings: a.recipe.servings,
    recipeItems: [{ id: a.ingredient.id, foodItemId: a.food.id, quantity: 50, details: "diced" }],
  });

  beforeAll(async () => {
    const databaseUrl = validateTestDatabase(testUrl!);
    db = new PrismaClient({ datasourceUrl: databaseUrl });
    const tables = await db.$queryRaw<{ count: bigint }[]>`SELECT COUNT(*) AS count FROM information_schema.tables WHERE table_schema = DATABASE()`;
    if (Number(tables[0]?.count) === 0) {
      // A fresh CI database exercises the upgrade path with real legacy duplicates.
      const temp = mkdtempSync(join(tmpdir(), "food-organizer-migrations-"));
      try {
        cpSync(resolve("prisma/schema.prisma"), join(temp, "schema.prisma"));
        cpSync(resolve("prisma/migrations/migration_lock.toml"), join(temp, "migrations/migration_lock.toml"), { recursive: true });
        for (const name of readdirSync(resolve("prisma/migrations"))) {
          if (/^\d/.test(name) && name < migrationName) cpSync(resolve("prisma/migrations", name), join(temp, "migrations", name), { recursive: true });
        }
        migrate(databaseUrl, join(temp, "schema.prisma"));
        legacy = await seedLegacyDuplicates(db);
      } finally {
        const root = resolve(tmpdir()) + sep;
        if (!resolve(temp).startsWith(root) || !temp.includes("food-organizer-migrations-")) throw new Error("Unexpected migration fixture path.");
        rmSync(temp, { recursive: true, force: true });
      }
    }
    migrate(databaseUrl);
    router = (await import("~/server/api/root")).appRouter;
  }, 180_000);

  beforeEach(async () => { a = await fixture(db); b = await fixture(db); });
  afterEach(async () => {
    if (a) await removeFixture(db, a.group.id);
    if (b) await removeFixture(db, b.group.id);
  });
  afterAll(async () => {
    if (legacy) await removeFixture(db, legacy.groupId);
    await db?.$disconnect();
  });

  it("keeps the default when joining, scopes tabs and revokes access on leave",async()=>{
    const personal=caller(a.user.id)
    const family=caller(a.user.id,undefined,b.group.id)
    await expect(family.recipes.getAllRecipes()).rejects.toMatchObject({code:"FORBIDDEN"})
    const invite=await caller(b.user.id).groups.createCode()
    await personal.groups.joinGroup({groupCode:invite.code})
    expect(await family.users.getMe()).toMatchObject({groupId:b.group.id,defaultGroupId:a.group.id,remindersEnabled:false})
    expect((await family.groups.getMyGroup()).users).toHaveLength(2)
    expect((await personal.recipes.getAllRecipes()).map(r=>r.id)).toEqual([a.recipe.id])
    await expect(family.recipes.createRecipe({...editRecipe(),recipeItems:[]})).rejects.toMatchObject({code:"CONFLICT"})
    const upload=await db.uploadedImage.create({data:{groupId:a.group.id,userId:a.user.id,url:"https://example.com/"+newId()+".png",createdAt:new Date(0)}})
    const local=await family.recipes.createRecipe({...editRecipe(),image:upload.url,previousHousehold:a.group.id,saveInCurrent:true,shareWith:[a.group.id],recipeItems:[{foodItemId:b.food.id,quantity:1,details:""}]})
    expect(local.groupId).toBe(b.group.id)
    expect(await personal.images.listUnusedImages()).toHaveLength(0)
    expect(await db.uploadedImage.count({where:{id:upload.id,pinnedBy:{some:{id:local.id}}}})).toBe(1)
    expect((await personal.recipes.getRecipe({id:local.id})).shared).toBe(true)
    expect((await family.users.getMe())?.defaultGroupId).toBe(a.group.id)
    await expect(family.recipes.createRecipe({...editRecipe(),saveInCurrent:true,recipeItems:[{foodItemId:a.food.id,quantity:1,details:""}]})).rejects.toThrow()
    await expect(family.recipes.setShares({id:b.recipe.id,groups:[a.group.id]})).rejects.toMatchObject({code:"FORBIDDEN"})
    expect(await family.recipes.shareSettings({id:b.recipe.id})).toMatchObject({canShare:false,options:[]})
    await personal.recipes.setShares({id:a.recipe.id,groups:[b.group.id]})
    expect((await family.recipes.getRecipe({id:a.recipe.id})).shared).toBe(true)
    const copy=await family.recipes.duplicateRecipe({id:b.recipe.id})
    expect(copy.groupId).toBe(a.group.id)
    await family.groups.setDefault()
    expect((await personal.users.getMe())?.defaultGroupId).toBe(b.group.id)
    await expect(family.groups.leaveGroup()).rejects.toMatchObject({code:"CONFLICT"})
    await caller(a.user.id,undefined,a.group.id).groups.setDefault()
    const saved=await personal.recipes.createRecipe({...editRecipe(),recipeItems:[],shareWith:[b.group.id]})
    await family.groups.leaveGroup()
    await expect(family.recipes.getAllRecipes()).rejects.toMatchObject({code:"FORBIDDEN"})
    await expect(caller(b.user.id).recipes.getRecipe({id:saved.id})).rejects.toThrow()
  })

  it("plans a shared recipe with matched, reusable and one-off ingredients and preserves the meal after revocation",async()=>{
    const owner=caller(a.user.id),recipient=caller(b.user.id)
    await db.groupMembership.create({data:{groupId:b.group.id,userId:a.user.id}})
    const makeFood=(name:string)=>db.foodItem.create({data:{groupId:a.group.id,name,unit:"g",multiples:1}})
    const rice=await makeFood("Rice"),spice=await makeFood("Spice")
    const saved=await owner.recipes.createRecipe({...editRecipe(),recipeItems:[a.food,rice,spice,spice].map(f=>({foodItemId:f.id,quantity:2,details:""})),servings:2})
    await owner.recipes.addComment({recipeId:saved.id,comment:"Private"})
    await owner.recipes.setShares({id:saved.id,groups:[b.group.id]})
    expect(await recipient.recipes.getRecipe({id:saved.id})).toMatchObject({shared:true,comments:[],groupId:null})
    await expect(recipient.recipes.archiveRecipe({id:saved.id})).rejects.toThrow()
    await expect(recipient.recipes.duplicateRecipe({id:saved.id})).rejects.toThrow()
    const preview=await recipient.meals.review({recipeId:saved.id})
    expect(preview.rows).toHaveLength(3)
    const choices=Object.fromEntries(preview.rows.filter(r=>!r.matches.length).map(r=>[r.id,r.name==="Rice"?"create":"manual"]))
    const plan={recipeId:saved.id,servings:3,datetime:new Date(),version:preview.version,requestId:randomUUID()}
    await expect(recipient.meals.upsertMeal(plan)).rejects.toMatchObject({code:"BAD_REQUEST"})
    expect(await db.foodItem.count({where:{groupId:b.group.id}})).toBe(1)
    const meal=await recipient.meals.upsertMeal({...plan,choices})
    expect((await recipient.meals.upsertMeal({...plan,choices})).id).toBe(meal.id)
    expect((await recipient.meals.review({recipeId:saved.id})).rows.filter(r=>!r.matches.length).map(r=>r.name)).toEqual(["Spice"])
    await expect(recipient.meals.upsertMeal({...plan,choices,requestId:randomUUID()})).rejects.toMatchObject({code:"CONFLICT"})
    const list=await recipient.list.getShoppingList()
    expect(list.itemsToBuy.filter(i=>i.mealId===meal.id)).toHaveLength(2)
    const item=list.customItems.find(i=>i.mealId===meal.id)!
    expect(item).toMatchObject({name:"Spice",quantity:6})
    expect((await owner.list.getShoppingList()).customItems).toHaveLength(1)
    await owner.recipes.setShares({id:saved.id,groups:[]})
    await expect(recipient.recipes.getRecipe({id:saved.id})).rejects.toThrow()
    expect((await recipient.recipes.getRecipe({id:meal.recipeId})).recipeItems).toHaveLength(4)
    expect((await recipient.recipes.getAllRecipes()).map(r=>r.id)).toEqual([b.recipe.id])
    await recipient.list.checkCustomListItem({id:item.id})
    await expect(recipient.meals.deleteMeal({id:meal.id})).rejects.toMatchObject({code:"CONFLICT"})
    await recipient.meals.upsertMeal({id:meal.id,recipeId:meal.recipeId,servings:5,datetime:meal.datetime})
    expect((await recipient.list.unCheckCustomListItem({id:item.id})).quantity).toBe(10)
    await recipient.meals.upsertMeal({id:meal.id,recipeId:meal.recipeId,servings:4,datetime:new Date(Date.now()+14*86400000)})
    expect((await recipient.list.getShoppingList()).customItems.map(i=>i.id)).toEqual([b.custom.id])
    await recipient.meals.deleteMeal({id:meal.id})
    expect(await db.customListItem.findUnique({where:{id:item.id}})).toBeNull()
    expect(await db.recipe.findUnique({where:{id:meal.recipeId}})).toBeNull()
  })
  it("normalizes, copies and clears recipe tags within the household", async () => {
    const client = caller(a.user.id, a.group.id);
    const draft = { ...editRecipe(), recipeItems: [] };
    const saved = await client.recipes.createRecipe({ ...draft, tags: " LUNCH, lunch, not   TESTED, " });
    expect(await client.recipes.getTags()).toEqual(["Lunch", "Not tested"]);
    expect(await caller(b.user.id, b.group.id).recipes.getTags()).toEqual([]);
    const copy = await client.recipes.duplicateRecipe({ id: saved.id });
    expect((await client.recipes.getRecipe({ id: copy.id })).tags).toBe("Lunch, Not tested");
    await client.recipes.updateRecipe({ ...draft, id: saved.id, tags: "" });
    const rows = await client.recipes.getAllRecipes({ includeIngredients: true });
    expect(rows.find(row => row.id === saved.id)?.tags).toBe("");
    expect(rows.find(row => row.id === copy.id)?.tags).toBe("Lunch, Not tested");
    const other = caller(b.user.id, b.group.id);
    expect((await other.recipes.getAllRecipes()).some(row => row.id === copy.id)).toBe(false);
    await expect(other.recipes.updateRecipe({ ...draft, id: copy.id, tags: "Breakfast" })).rejects.toThrow();
  });

  it("upgrades duplicate legacy rows without losing assigned items or purchase quantities", async context => {
    if (!legacy) { context.skip(); return; } // Reuse an existing test DB without resetting it.
    expect(await db.groupMembership.findFirst({where:{userId:legacy.userId,groupId:legacy.groupId}})).toBeTruthy()
    expect(await db.meal.findUnique({where:{id:legacy.mealId}})).toMatchObject({groupId:legacy.groupId})
    expect(await db.category.findMany({ where: { groupId: legacy.groupId } })).toHaveLength(1);
    expect(await db.foodItem.findUnique({ where: { id: legacy.foodId } })).toMatchObject({ categoryId: legacy.categoryA });
    expect(await db.customListItem.findUnique({ where: { id: legacy.customId } })).toMatchObject({ categoryId: legacy.categoryA });
    expect(await db.likedRecipe.findMany({ where: { recipeId: legacy.recipeId } })).toMatchObject([{ id: legacy.likeA }]);
    expect(await db.boughtFoodItem.findMany({ where: { groupId: legacy.groupId } })).toMatchObject([{ id: legacy.purchaseA, quantity: 100 }]);
  });

  it("scopes reads and destructive targets using membership despite a forged household claim", async () => {
    const client = caller(a.user.id, b.group.id);
    expect((await client.recipes.getAllRecipes()).map(row => row.id)).toEqual([a.recipe.id]);
    await expect(client.recipes.getRecipe({ id: b.recipe.id })).rejects.toThrow();
    await expect(client.foodItems.getFoodItem({ id: b.food.id })).rejects.toThrow();
    await expect(client.groups.get(b.group.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(client.categories.deleteCategory({ categoryId: b.category.id })).rejects.toThrow();
    await expect(client.foodItems.deleteFoodItem({ id: b.food.id })).rejects.toThrow();
    await expect(client.recipes.updateRecipe({ ...editRecipe(), id: b.recipe.id })).rejects.toThrow();
    await client.list.deleteCustomListItem({ id: b.custom.id });
    expect(await db.customListItem.findUnique({ where: { id: b.custom.id } })).not.toBeNull();
    expect(await db.category.findUnique({ where: { id: b.category.id } })).not.toBeNull();
    expect(await db.recipe.findUnique({ where: { id: b.recipe.id } })).toMatchObject({ name: b.recipe.name });
  });

  it("counts only active household recipes and searches their ingredients", async () => {
    const client = caller(a.user.id, b.group.id);
    expect((await client.users.getMe())?.group?._count.recipes).toBe(1);
    const recipes = await client.recipes.getAllRecipes({ includeIngredients: true });
    expect(recipes.map(row => row.recipeItems)).toEqual([[{ foodItem: { name: a.food.name } }]]);
    await client.recipes.archiveRecipe({ id: a.recipe.id });
    expect((await client.users.getMe())?.group?._count.recipes).toBe(0);
  });

  it("denies tenant procedures immediately after database membership is removed", async () => {
    const client = caller(a.user.id, a.group.id);
    await db.user.update({ where: { id: a.user.id }, data: { groupId: null } });
    try { await expect(client.recipes.getAllRecipes()).rejects.toMatchObject({ code: "FORBIDDEN" }); }
    finally { await db.user.delete({ where: { id: a.user.id } }); }
  });

  it("rejects cross-household related IDs without partial writes", async () => {
    const client = caller(a.user.id);
    await expect(client.recipes.createRecipe({ ...editRecipe(), recipeItems: [{ foodItemId: b.food.id, quantity: 20, details: "" }] })).rejects.toThrow();
    await expect(client.categories.link({ foodItemId: a.food.id, categoryId: b.category.id })).rejects.toThrow();
    await expect(client.foodItems.createFoodItem({ name: "Cross group", unit: "g", multiples: 1, categoryId: b.category.id })).rejects.toThrow();
    await expect(client.list.upsertCustomListItem({ name: "Cross group", categoryId: b.category.id })).rejects.toThrow();
    await expect(client.recipes.like({ recipeId: b.recipe.id })).rejects.toThrow();
    await expect(client.recipes.addComment({ recipeId: b.recipe.id, comment: "Cross group" })).rejects.toThrow();
    await expect(client.meals.upsertMeal({ recipeId: b.recipe.id, servings: 2, datetime: new Date() })).rejects.toThrow();
    await expect(client.list.addBoughtItems({ items: [{ mealId: a.meal.id, recipeItemId: a.ingredient.id }, { mealId: b.meal.id, recipeItemId: b.ingredient.id }] })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await db.recipe.count({ where: { groupId: a.group.id } })).toBe(1);
    expect(await db.foodItem.count({ where: { groupId: a.group.id } })).toBe(1);
    expect(await db.customListItem.count({ where: { groupId: a.group.id } })).toBe(1);
    expect(await db.boughtFoodItem.count({ where: { groupId: a.group.id } })).toBe(0);
    expect(await db.likedRecipe.count({ where: { userId: a.user.id } })).toBe(0);
  });

  it("rejects an ingredient belonging to another recipe in the same household", async () => {
    const other = await db.recipe.create({ data: { name: "Other soup", description: "", instructions, totalTimeMin: 5, groupId: a.group.id,
      recipeItems: { create: { foodItemId: a.food.id, quantityPerServing: 1 } } }, include: { recipeItems: true } });
    await expect(caller(a.user.id).list.addBoughtItem({ mealId: a.meal.id, recipeItemId: other.recipeItems[0]!.id })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("preserves ingredient and purchase IDs and quantity snapshots across recipe edits", async () => {
    const client = caller(a.user.id);
    const bought = await client.list.addBoughtItem({ mealId: a.meal.id, recipeItemId: a.ingredient.id });
    await client.recipes.updateRecipe({ ...editRecipe(), name: "Renamed carrot soup" });
    expect(await db.recipeFoodItem.findMany({ where: { recipeId: a.recipe.id } })).toMatchObject([{ id: a.ingredient.id }]);
    expect(await db.boughtFoodItem.findUnique({ where: { id: bought.id } })).toMatchObject({ id: bought.id, quantity: 100 });
    await client.recipes.updateRecipe({ ...editRecipe(), recipeItems: [{ ...editRecipe().recipeItems[0]!, quantity: 200 }] });
    expect(await db.boughtFoodItem.findUnique({ where: { id: bought.id } })).toMatchObject({ quantity: 100 });
    await expect(client.recipes.updateRecipe({ ...editRecipe(), recipeItems: [] })).rejects.toMatchObject({ code: "CONFLICT" });
    expect(await db.recipeFoodItem.findUnique({ where: { id: a.ingredient.id } })).not.toBeNull();
  });

  it("unassigns category contents and blocks deleting referenced ingredients", async () => {
    const client = caller(a.user.id);
    await client.categories.deleteCategory({ categoryId: a.category.id });
    expect(await db.foodItem.findUnique({ where: { id: a.food.id } })).toMatchObject({ categoryId: null });
    expect(await db.customListItem.findUnique({ where: { id: a.custom.id } })).toMatchObject({ categoryId: null });
    await expect(client.foodItems.deleteFoodItem({ id: a.food.id })).rejects.toThrow();
    expect(await db.recipeFoodItem.findUnique({ where: { id: a.ingredient.id } })).not.toBeNull();
    expect(await db.foodItem.findUnique({ where: { id: a.food.id } })).not.toBeNull();
  });

  it("keeps concurrent likes and purchases idempotent at the database boundary", async () => {
    const client = caller(a.user.id);
    const likes = await Promise.all(Array.from({ length: 4 }, () => client.recipes.like({ recipeId: a.recipe.id })));
    expect(new Set(likes.map(row => row.id)).size).toBe(1);
    const purchases = await Promise.all(Array.from({ length: 4 }, () => client.list.addBoughtItem({ mealId: a.meal.id, recipeItemId: a.ingredient.id })));
    expect(new Set(purchases.map(row => row.id)).size).toBe(1);
    expect(await db.boughtFoodItem.count({ where: { groupId: a.group.id } })).toBe(1);
    expect(await db.likedRecipe.count({ where: { userId: a.user.id, recipeId: a.recipe.id } })).toBe(1);
  });

  it("creates custom items with their category and updates without duplication", async () => {
    const client = caller(a.user.id);
    const created = await client.list.upsertCustomListItem({ name: "Coffee", quantity: 1, unit: "bag", categoryId: a.category.id });
    expect(created.categoryId).toBe(a.category.id);
    const updated = await client.list.upsertCustomListItem({ id: created.id, name: "Ground coffee", quantity: 2, categoryId: null });
    expect(updated).toMatchObject({ id: created.id, name: "Ground coffee", quantity: 2, categoryId: null });
    expect(await db.customListItem.count({ where: { groupId: a.group.id } })).toBe(2);
  });

  it("scopes uploaded image cleanup and preserves case-sensitive Blob paths", async () => {
    const old = new Date(Date.now() - 48 * 60 * 60 * 1000);
    const unused = await db.uploadedImage.create({ data: { groupId: a.group.id, url: "https://test.public.blob.vercel-storage.com/Photo.png", createdAt: old } });
    const used = await db.uploadedImage.create({ data: { groupId: a.group.id, url: "https://test.public.blob.vercel-storage.com/photo.png", createdAt: old } });
    const recent = await db.uploadedImage.create({ data: { groupId: a.group.id, url: "https://test.public.blob.vercel-storage.com/recent.png" } });
    const foreign = await db.uploadedImage.create({ data: { groupId: b.group.id, url: "https://test.public.blob.vercel-storage.com/foreign.png", createdAt: old } });
    await db.recipe.update({ where: { id: a.recipe.id }, data: { image: used.url } });
    const client = caller(a.user.id);
    expect((await client.images.listUnusedImages()).map(row => row.id)).toEqual([unused.id]);
    await expect(client.images.deleteUnusedImage({ id: used.id })).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(client.images.deleteUnusedImage({ id: recent.id })).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(client.images.deleteUnusedImage({ id: foreign.id })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(blobDelete).not.toHaveBeenCalled();
    expect(await db.uploadedImage.count({ where: { groupId: a.group.id } })).toBe(3);
  });
});
