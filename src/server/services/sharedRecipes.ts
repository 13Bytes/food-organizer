import { ingredientKey as key } from "~/lib/ingredientKey"
import type { Prisma } from "@prisma/client"
import { TRPCError } from "@trpc/server"
import { createHash } from "node:crypto"
import { z } from "zod"
import { parseInstructions } from "~/types/instructions"

type Tx = Prisma.TransactionClient
export const visibleRecipe = (groupId: string) => ({
  OR: [
    { groupId },
    {
      archivedAt: null,
      isSnapshot: false,
      shares: { some: { recipientGroupId: groupId } },
    },
  ],
})
export async function defaultHousehold(tx: Tx, userId: string) {
  const user = await tx.user.findUniqueOrThrow({
    where: { id: userId },
    select: { groupId: true, memberships: { select: { groupId: true } } },
  })
  if (
    !user.groupId ||
    !user.memberships.some((m) => m.groupId === user.groupId)
  )
    throw new TRPCError({ code: "FORBIDDEN" })
  return user.groupId
}
export async function grantRows(
  tx: Tx,
  userId: string,
  owner: string,
  ids: string[],
) {
  const groups = [...new Set(ids)]
  const memberships = await tx.groupMembership.count({
    where: { userId, groupId: { in: [owner, ...groups] } },
  })
  if (groups.includes(owner) || memberships !== groups.length + 1)
    throw new TRPCError({ code: "FORBIDDEN" })
  return groups.map((recipientGroupId) => ({
    recipientGroupId,
    grantedById: userId,
  }))
}
const displayFood = { name: true, unit: true, details: true } as const
const food = z.object({
  name: z.string(),
  unit: z.string(),
  details: z.string().nullable(),
})
export const savedLines = z.array(
  z.object({
    id: z.string(),
    quantityPerServing: z.number(),
    details: z.string().nullable(),
    foodItem: food,
  }),
)
export async function reviewRecipe(
  tx: Tx,
  groupId: string,
  recipeId: string,
  copyFrom?: string,
) {
  const recipe = await tx.recipe.findFirstOrThrow({
    where: {
      id: recipeId,
      isSnapshot: false,
      ...(copyFrom
        ? { groupId: copyFrom }
        : {
            archivedAt: null,
            shares: { some: { recipientGroupId: groupId } },
          }),
    },
    select: {
      id: true,
      groupId: true,
      name: true,
      description: true,
      tags: true,
      image: true,
      instructions: true,
      servings: true,
      totalTimeMin: true,
      recipeItems: {
        orderBy: { id: "asc" },
        select: {
          id: true,
          details: true,
          quantityPerServing: true,
          foodItem: { select: displayFood },
        },
      },
    },
  })
  const catalog = await tx.foodItem.findMany({
    where: { groupId },
    select: { ...displayFood, id: true },
    orderBy: { id: "asc" },
  })
  const byKey = new Map<string, typeof catalog>()
  for (const item of catalog) {
    const k = key(item)
    const matches = byKey.get(k) ?? []
    matches.push(item)
    byKey.set(k, matches)
  }
  const rows = new Map<
    string,
    {
      id: string
      name: string
      details: string | null
      unit: string
      quantityPerServing: number
      matches: typeof catalog
    }
  >()
  for (const line of recipe.recipeItems) {
    const k = key(line.foodItem)
    const row = rows.get(k) ?? {
      id: line.id,
      ...line.foodItem,
      quantityPerServing: 0,
      matches: byKey.get(k) ?? [],
    }
    row.quantityPerServing += line.quantityPerServing
    rows.set(k, row)
  }
  const version = createHash("sha256")
    .update(JSON.stringify([recipe, [...rows.values()]]))
    .digest("hex")
  return { recipe, rows, version }
}
export async function pinImages(
  tx: Tx,
  recipe: { groupId: string; image: string | null; instructions: string },
  uploader?: string,
) {
  const urls = new Set<string>()
  if (recipe.image) urls.add(recipe.image)
  for (const block of parseInstructions(recipe.instructions)?.blocks ?? [])
    if (block.type === "image") urls.add(block.data.file.url)
  if (!urls.size) return { connect: [] }
  const images = await tx.uploadedImage.findMany({
    where: {
      groupId: recipe.groupId,
      ...(uploader
        ? {
            userId: uploader,
            group: { memberships: { some: { userId: uploader } } },
          }
        : {}),
      url: { in: [...urls].map((u) => u.split(/[?#]/)[0]!) },
    },
    select: { id: true },
  })
  return { connect: images }
}
export async function materialize(
  tx: Tx,
  groupId: string,
  review: Awaited<ReturnType<typeof reviewRecipe>>,
  choices: Record<string, string>,
  snapshot: boolean,
) {
  const { recipe, rows } = review
  const ids = new Map<string, string>()
  const manual = []
  for (const [k, row] of rows) {
    const choice = choices[row.id]
    if (row.matches.length === 1) {
      ids.set(k, row.matches[0]!.id)
      continue
    }
    if (choice === "manual" && snapshot) {
      manual.push({
        name: row.name,
        unit: row.unit,
        details: recipe.name,
        quantityPerServing: row.quantityPerServing,
        groupId,
      })
      continue
    }
    if (choice === "create") {
      const created = await tx.foodItem.create({
        data: {
          groupId,
          name: row.name,
          details: row.details,
          unit: row.unit,
          multiples: 1,
        },
      })
      ids.set(k, created.id)
    } else if (choice && row.matches.some((f) => f.id === choice))
      ids.set(k, choice)
    else
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Choose how to handle each missing ingredient.",
      })
  }
  const lines = recipe.recipeItems.flatMap((line) => {
    const foodItemId = ids.get(key(line.foodItem))
    return foodItemId
      ? [
          {
            foodItemId,
            details: line.details,
            quantityPerServing: line.quantityPerServing,
          },
        ]
      : []
  })
  return { lines, manual }
}
