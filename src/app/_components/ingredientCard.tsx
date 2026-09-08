import type { RouterOutputs } from "~/trpc/react"

type FoodItem = RouterOutputs["foodItems"]["getAllFoodItems"][number]

export default function IngredientCard({
  initialData: item,
}: {
  id?: string
  initialData?: FoodItem
}) {
  if (!item) return null
  return (
    <div className="rounded-box border-base-300 bg-base-200 h-full border p-4 text-left">
      <p className="font-semibold break-words">{item.name}</p>
      <p className="text-base-content/80 mt-1 text-sm">
        {item.category?.name ?? "Uncategorized"}
      </p>
      {item.details && (
        <p className="mt-2 text-sm break-words">{item.details}</p>
      )}
      <p className="mt-2 text-sm">
        Pack: {item.multiples} {item.unit}
      </p>
      {item.description && (
        <p className="text-base-content/80 mt-2 text-sm break-words">
          {item.description}
        </p>
      )}
      {item.shoppingIgnore && (
        <p className="mt-2 text-xs">Excluded from shopping</p>
      )}
    </div>
  )
}
