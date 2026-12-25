import type { Locale } from "~/i18n/messages"
import categories from "./categories.json"
import foodItems from "./foodItems.json"

type StarterText = { name: string; details: string; description: string }
type StarterCategory = keyof typeof categories
type StarterItem = StarterText & {
  category: StarterCategory
  de: StarterText
  unit: string
  multiples: number
  shoppingIgnore?: boolean
}

const germanUnits: Record<string, string> = {
  pcs: "Stk.",
  cloves: "Zehen",
  bunch: "Bund",
}

// Grocery store sections. Some start empty, ready for custom shopping items.
export function commonCategories(groupId: string, locale: Locale = "en") {
  return Object.values(categories).map((names) => ({
    name: names[locale],
    groupId,
  }))
}

// Seed once in the creator's language. Pack sizes are shared across locales.
// Pass the household's saved categories to link each ingredient to its section.
export function commonIngredients(
  groupId: string,
  locale: Locale = "en",
  savedCategories: { id: string; name: string }[] = [],
) {
  const categoryIds = new Map(savedCategories.map(({ id, name }) => [name, id]))
  return (foodItems as StarterItem[]).map(
    ({ de, unit, multiples, category, shoppingIgnore = false, ...en }) => ({
      ...(locale === "de" ? de : en),
      unit: locale === "de" ? (germanUnits[unit] ?? unit) : unit,
      multiples,
      shoppingIgnore,
      categoryId: categoryIds.get(categories[category][locale]) ?? null,
      groupId,
    }),
  )
}
