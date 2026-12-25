import { useEffect, useState, useSyncExternalStore } from "react"
import { recipeTags } from "../../src/lib/recipeTags"
import {
  addCalendarDays,
  dateKeyInZone,
  dateRangeForDays,
  localDateTimeToInstant,
} from "../../src/lib/dates"
import type {
  api as RealApi,
  RouterInputs,
  RouterOutputs,
} from "../../src/trpc/react"
export type { RouterInputs, RouterOutputs } from "../../src/trpc/react"

const uid = (n: number) => `cm${String(n).padStart(23, "0")}`
const groupId = uid(1)
export const timeZone = "Europe/Berlin"
export const today = dateKeyInZone(new Date(), timeZone)
let nextId = 100
let version = 0
const listeners = new Set<() => void>()
const emit = () => {
  version++
  listeners.forEach((listener) => listener())
}
function useVersion() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    () => version,
  )
}
let failNext = false
export function failNextMutation() {
  failNext = true
}
type Category = RouterOutputs["categories"]["getAll"][number]
let categories: Category[] = [
  { id: uid(2), name: "Fresh produce", description: null, groupId },
  { id: uid(3), name: "Pantry", description: null, groupId },
  { id: uid(4), name: "Dairy & chilled", description: null, groupId },
]
type Food = RouterOutputs["foodItems"]["getAllFoodItems"][number]
let ingredients: Food[] = [
  [
    "Cherry tomatoes",
    "Ripe, mixed colours",
    "Sweet tomatoes for roasting",
    "g",
    250,
    0,
  ],
  ["Chickpeas", "Canned, drained", "A useful plant protein", "can", 1, 1],
  ["Baby spinach", "Fresh leaves", "Wash before using", "g", 100, 0],
  ["Greek yogurt", "Plain, full fat", "For creamy dressings", "g", 200, 2],
  ["Wholewheat pasta", "Fusilli or penne", "Dried pasta", "g", 500, 1],
  [
    "Extra virgin olive oil",
    "Cold pressed",
    "For dressings and cooking",
    "ml",
    250,
    1,
  ],
].map((entry, index) => {
  const category = categories[Number(entry[5])]!
  return {
    id: uid(index + 10),
    name: String(entry[0]),
    details: String(entry[1]),
    description: String(entry[2]),
    unit: String(entry[3]),
    multiples: Number(entry[4]),
    shoppingIgnore: false,
    groupId,
    categoryId: category.id,
    category,
  }
})
type Detail = RouterOutputs["recipes"]["getRecipe"]
type Recipe = Omit<Detail, "recipeItems" | "groupId"> & {
  groupId: string
  recipeItems: (Detail["recipeItems"][number] & {
    foodItem: Food
    recipeId: string
  })[]
}
const owned = {
  shared: false,
  readOnly: false,
  isSnapshot: false,
  sourceRecipeId: null,
  snapshotLines: undefined,
  createdById: undefined,
  canShare: true,
}
let recipes: Recipe[] = [
  "Roasted tomato & chickpea bowls",
  "Creamy spinach pasta",
  "Lemon yogurt breakfast",
  "Sunday vegetable tray bake",
].map((name, index) => {
  const id = uid(30 + index)
  return {
    id,
    name,
    ...owned,
    tags: ["Lunch, Not tested", "Lunch", "Breakfast"][index] ?? null,
    description: [
      "Colourful roasted vegetables with a quick lemon dressing.",
      "A comforting weeknight meal, ready in half an hour.",
      "Thick yogurt with fresh fruit and toasted oats.",
      "A simple family favourite from the archive.",
    ][index]!,
    servings: 2,
    totalTimeMin: 30 + index * 5,
    image: null,
    groupId,
    archivedAt: index === 3 ? new Date() : null,
    comments: [],
    instructions: JSON.stringify({
      blocks: [
        { type: "header", data: { text: "Method", level: 2 } },
        {
          type: "paragraph",
          data: {
            text: "Preheat the oven to 200°C. Toss the vegetables with olive oil and roast until tender.",
          },
        },
        {
          type: "paragraph",
          data: {
            text: "Stir the yogurt with lemon juice, then serve alongside the vegetables.",
          },
        },
      ],
    }),
    recipeItems: [
      ingredients[index % 3]!,
      ingredients[(index + 1) % 5]!,
      ingredients[5]!,
    ].map((foodItem, itemIndex) => ({
      id: uid(50 + index * 3 + itemIndex),
      recipeId: id,
      foodItemId: foodItem.id,
      foodItem,
      quantityPerServing: foodItem.unit === "can" ? 0.5 : 100,
      quantity: foodItem.unit === "can" ? 1 : 200,
      details: itemIndex === 0 ? "Roughly chopped" : null,
    })),
  }
})
type Meal = RouterOutputs["meals"]["getNextMeals"][number] & { recipe: Recipe }
let meals: Meal[] = [0, 1, 2, 4].map((day, index) => {
  const recipe = recipes[index % 2]!
  return {
    id: uid(70 + index),
    groupId,
    requestId: null,
    servings: index === 2 ? 4 : 2,
    datetime: localDateTimeToInstant(
      `${addCalendarDays(today, day)}T18:30`,
      timeZone,
    ),
    recipeId: recipe.id,
    recipe,
  }
})
type Custom = RouterOutputs["list"]["getShoppingList"]["customItems"][number]
let customItems: Custom[] = [
  {
    id: uid(80),
    groupId,
    name: "Sourdough bread",
    details: "One large loaf, sliced",
    quantity: 1,
    unit: "loaf",
    categoryId: null,
    category: null,
    foodItemId: null,
    mealId: null,
    quantityPerServing: null,
    createdAt: new Date(),
    boughtAt: null,
  },
  {
    id: uid(81),
    groupId,
    name: "Coffee beans",
    details: "Medium roast",
    quantity: 1,
    unit: "bag",
    categoryId: categories[1]!.id,
    category: categories[1]!,
    foodItemId: null,
    mealId: null,
    quantityPerServing: null,
    createdAt: new Date(),
    boughtAt: new Date(),
  },
]
type Purchase =
  RouterOutputs["list"]["getShoppingList"]["recentlyBought"][number]
let purchases: Purchase[] = []

function range(input: unknown) {
  const value = (input ?? {}) as { startDate?: string; days?: number }
  const startDate = value.startDate ?? today
  const days = value.days ?? 7
  return { startDate, days, ...dateRangeForDays(startDate, days, timeZone) }
}
function dataFor(route: string, input: unknown): unknown {
  const value = (input ?? {}) as { id?: string; includeArchived?: boolean }
  if (route === "groups.getMyGroup")
    return { id: groupId, name: "The Example Household", timeZone, users: [] }
  if (route === "categories.getAll") return categories
  if (route === "foodItems.getAllFoodItems") return ingredients
  if (route === "recipes.getRecipe")
    return recipes.find((recipe) => recipe.id === value.id)
  if (route === "recipes.getTags")
    return recipeTags(recipes.map(({ tags }) => tags).join(","))
  if (route === "recipes.getAllRecipes")
    return recipes
      .filter((recipe) => value.includeArchived || !recipe.archivedAt)
      .map((recipe) => ({
        ...recipe,
        meals: meals.filter((meal) => meal.recipeId === recipe.id),
      }))
  if (route === "meals.getNextMeals") {
    const selected = range(input)
    return meals.filter(
      (meal) => meal.datetime >= selected.start && meal.datetime < selected.end,
    )
  }
  if (route === "list.getShoppingList") {
    const selected = range(input)
    return {
      startDate: selected.startDate,
      days: selected.days,
      timeZone,
      customItems,
      recentlyBought: purchases,
      itemsToBuy: meals
        .filter(
          (meal) =>
            meal.datetime >= selected.start && meal.datetime < selected.end,
        )
        .flatMap((meal) =>
          meal.recipe.recipeItems
            .filter(
              (item) =>
                !purchases.some(
                  (purchase) =>
                    purchase.mealId === meal.id &&
                    purchase.recipeItemId === item.id,
                ),
            )
            .map((item) => ({
              ...item,
              foodItem: ingredients.find(
                (food) => food.id === item.foodItemId,
              )!,
              quantity: item.quantityPerServing * meal.servings,
              mealId: meal.id,
              meal: meal.recipe.name,
              requiredAt: meal.datetime,
            })),
        ),
    }
  }
  return undefined
}

async function mutate(route: string, input: unknown): Promise<unknown> {
  await new Promise((resolve) => setTimeout(resolve, 450))
  if (failNext) {
    failNext = false
    throw new Error(
      "Preview: this save failed. Your changes are still here; please retry.",
    )
  }
  const data = input as Record<string, unknown>
  let result: unknown = { id: String(data.id ?? uid(nextId++)) }
  if (route === "list.addBoughtItems") {
    for (const item of (input as RouterInputs["list"]["addBoughtItems"])
      .items) {
      const meal = meals.find((meal) => meal.id === item.mealId)!
      const recipeItem = meal.recipe.recipeItems.find(
        (ingredient) => ingredient.id === item.recipeItemId,
      )!
      if (
        !purchases.some(
          (purchase) =>
            purchase.mealId === item.mealId &&
            purchase.recipeItemId === item.recipeItemId,
        )
      )
        purchases = [
          ...purchases,
          {
            id: uid(nextId++),
            groupId,
            ...item,
            createdAt: new Date(),
            quantity: recipeItem.quantityPerServing * meal.servings,
            recipeItem,
            meal,
          },
        ]
    }
  } else if (route === "list.removeBoughtItem")
    purchases = purchases.filter((item) => item.id !== data.id)
  else if (
    route === "list.checkCustomListItem" ||
    route === "list.unCheckCustomListItem"
  )
    customItems = customItems.map((item) =>
      item.id === data.id
        ? { ...item, boughtAt: route.includes("unCheck") ? null : new Date() }
        : item,
    )
  else if (route === "list.deleteCustomListItem")
    customItems = customItems.filter((item) => item.id !== data.id)
  else if (route === "list.upsertCustomListItem") {
    const value = input as RouterInputs["list"]["upsertCustomListItem"]
    const item: Custom = {
      id: value.id ?? uid(nextId++),
      groupId,
      name: value.name,
      details: value.details ?? null,
      quantity: value.quantity ?? null,
      unit: value.unit ?? null,
      categoryId: value.categoryId ?? null,
      category:
        categories.find((category) => category.id === value.categoryId) ?? null,
      foodItemId: null,
      mealId: null,
      quantityPerServing: null,
      boughtAt:
        customItems.find((item) => item.id === value.id)?.boughtAt ?? null,
      createdAt: new Date(),
    }
    customItems = [...customItems.filter((old) => old.id !== item.id), item]
    result = item
  } else if (route === "meals.upsertMeal") {
    const value = input as RouterInputs["meals"]["upsertMeal"]
    const recipe = recipes.find((recipe) => recipe.id === value.recipeId)!
    const meal = {
      ...value,
      groupId,
      requestId: null,
      id: value.id ?? uid(nextId++),
      recipe,
    }
    meals = [...meals.filter((old) => old.id !== meal.id), meal]
    result = meal
  } else if (route === "meals.deleteMeal")
    meals = meals.filter((meal) => meal.id !== data.id)
  else if (
    route === "recipes.archiveRecipe" ||
    route === "recipes.restoreRecipe"
  )
    recipes = recipes.map((recipe) =>
      recipe.id === data.id
        ? {
            ...recipe,
            archivedAt: route.includes("restore") ? null : new Date(),
          }
        : recipe,
    )
  else if (route === "recipes.duplicateRecipe") {
    const original = recipes.find((recipe) => recipe.id === data.id)!
    const recipe = {
      ...original,
      id: uid(nextId++),
      name: `${original.name} (copy)`,
      archivedAt: null,
    }
    recipes = [...recipes, recipe]
    result = recipe
  } else if (route === "foodItems.deleteFoodItem")
    ingredients = ingredients.filter((item) => item.id !== data.id)
  else if (route === "foodItems.createFoodItem") {
    const value = input as RouterInputs["foodItems"]["createFoodItem"]
    const item: Food = {
      ...value,
      id: value.id ?? uid(nextId++),
      groupId,
      details: value.details ?? null,
      description: value.description ?? null,
      shoppingIgnore: value.shoppingIgnore ?? false,
      categoryId: value.categoryId ?? null,
      category:
        categories.find((category) => category.id === value.categoryId) ?? null,
    }
    ingredients = [...ingredients.filter((old) => old.id !== item.id), item]
    result = item
  } else if (
    route === "categories.addCategory" ||
    route === "categories.updateCategory"
  ) {
    const category: Category = {
      id: String(data.id ?? uid(nextId++)),
      name: String(data.name),
      groupId,
      description: null,
    }
    categories = [
      ...categories.filter((old) => old.id !== category.id),
      category,
    ]
    ingredients = ingredients.map((item) =>
      item.categoryId === category.id ? { ...item, category } : item,
    )
    result = category
  } else if (route === "categories.deleteCategory") {
    categories = categories.filter(
      (category) => category.id !== data.categoryId,
    )
    ingredients = ingredients.map((item) =>
      item.categoryId === data.categoryId
        ? { ...item, categoryId: null, category: null }
        : item,
    )
    customItems = customItems.map((item) =>
      item.categoryId === data.categoryId
        ? { ...item, categoryId: null, category: null }
        : item,
    )
  } else if (
    route === "recipes.updateRecipe" ||
    route === "recipes.createRecipe"
  ) {
    const value = input as RouterInputs["recipes"]["updateRecipe"]
    const id = value.id ?? uid(nextId++)
    const recipe: Recipe = {
      ...owned,
      ...value,
      id,
      image: value.image ?? null,
      tags: value.tags ?? null,
      groupId,
      archivedAt: null,
      comments: [],
      recipeItems: value.recipeItems.map((item) => ({
        id: item.id ?? uid(nextId++),
        recipeId: id,
        foodItemId: item.foodItemId,
        quantityPerServing: item.quantity / value.servings,
        quantity: item.quantity,
        details: item.details,
        foodItem: ingredients.find((food) => food.id === item.foodItemId)!,
      })),
    }
    recipes = [...recipes.filter((old) => old.id !== id), recipe]
    result = recipe
  }
  emit()
  return result
}

function hooks(route: string) {
  return {
    useQuery(input?: unknown) {
      useVersion()
      return {
        data: dataFor(route, input),
        isLoading: false,
        isFetching: false,
        isError: false,
        error: null,
        refetch: async () => {
          emit()
        },
      }
    },
    useMutation() {
      const [isPending, setPending] = useState(false)
      const mutateAsync = async (input: unknown) => {
        setPending(true)
        try {
          return await mutate(route, input)
        } finally {
          setPending(false)
        }
      }
      return { isPending, mutateAsync, reset: () => undefined }
    },
    useSubscription(_input: unknown, options: { onStarted?: () => void }) {
      useEffect(() => {
        options.onStarted?.()
      }, [])
      return { status: "pending" }
    },
  }
}
const utility = {
  invalidate: async () => undefined,
  getAll: { setData: () => undefined },
  getShoppingList: { invalidate: async () => undefined },
}
const namespace = (name: string, routes: string[]) =>
  Object.fromEntries(routes.map((route) => [route, hooks(`${name}.${route}`)]))
export const api = {
  useUtils: () => ({
    list: utility,
    meals: utility,
    recipes: utility,
    foodItems: utility,
    categories: utility,
  }),
  groups: namespace("groups", ["getMyGroup"]),
  categories: namespace("categories", [
    "getAll",
    "addCategory",
    "updateCategory",
    "deleteCategory",
  ]),
  foodItems: namespace("foodItems", [
    "getAllFoodItems",
    "createFoodItem",
    "deleteFoodItem",
  ]),
  meals: namespace("meals", ["getNextMeals", "upsertMeal", "deleteMeal"]),
  recipes: namespace("recipes", [
    "getTags",
    "getAllRecipes",
    "getRecipe",
    "archiveRecipe",
    "restoreRecipe",
    "duplicateRecipe",
    "updateRecipe",
    "createRecipe",
  ]),
  list: namespace("list", [
    "getShoppingList",
    "getShoppingChanges",
    "addBoughtItems",
    "removeBoughtItem",
    "checkCustomListItem",
    "unCheckCustomListItem",
    "deleteCustomListItem",
    "upsertCustomListItem",
  ]),
} as unknown as typeof RealApi

export function usePreviewRecipe(id?: string) {
  useVersion()
  return recipes.find((recipe) => recipe.id === id) ?? recipes[0]!
}
