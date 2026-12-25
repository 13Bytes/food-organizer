const normalize = (value: string | null) =>
  (value ?? "").normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase()
type Ingredient = {
  name: string
  details: string | null
  unit: string
}
export function ingredientKey(item: Ingredient) {
  return JSON.stringify([
    normalize(item.name),
    normalize(item.details),
    item.unit.trim(),
  ])
}

export function matchDraftIngredient<T extends Ingredient & { id: string }>(
  source: T,
  catalog: T[],
) {
  const key = ingredientKey(source)
  const matches = catalog.filter((food) => ingredientKey(food) === key)
  return (
    matches.find((food) => food.id === source.id) ??
    (matches.length === 1 ? matches[0] : undefined)
  )
}
