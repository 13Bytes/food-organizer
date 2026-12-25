import type { Locale } from "~/i18n/messages"
import foodItems from "./foodItems.json"

type StarterText = { name: string; details: string; description: string }
type StarterItem = StarterText & {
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

// Seed once in the creator's language. Pack sizes are shared across locales.
export function commonIngredients(groupId: string, locale: Locale = "en") {
  return (foodItems as StarterItem[]).map(
    ({ de, unit, multiples, shoppingIgnore = false, ...en }) => ({
      ...(locale === "de" ? de : en),
      unit: locale === "de" ? (germanUnits[unit] ?? unit) : unit,
      multiples,
      shoppingIgnore,
      groupId,
    }),
  )
}
