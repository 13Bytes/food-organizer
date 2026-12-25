"use client"
import { useI18n } from "~/i18n/client"
import { Pencil, ShoppingBasket } from "lucide-react"
import type { RouterOutputs } from "~/trpc/react"

type FoodItem = RouterOutputs["foodItems"]["getAllFoodItems"][number]

export default function IngredientCard({
  initialData: item,
}: {
  initialData: FoodItem
}) {
  const { locale, t } = useI18n()

  return (
    <span className="border-base-300 bg-base-100 group-hover:border-primary flex h-full flex-col rounded-2xl border p-4 text-left [overflow-wrap:anywhere] transition-colors">
      <span className="text-primary flex items-center justify-between gap-3">
        <span className="text-sm font-medium">
          {item.category?.name ?? t("Uncategorized")}
        </span>
        <Pencil
          aria-hidden="true"
          className="text-base-content/50 group-hover:text-primary size-4 shrink-0"
        />
      </span>
      <span className="mt-2 text-lg font-semibold">{item.name}</span>
      {item.details && <span className="text-sm">{item.details}</span>}
      {item.description && (
        <span className="text-base-content/70 mt-1 line-clamp-3 text-sm">
          {item.description}
        </span>
      )}
      <span className="mt-auto flex flex-wrap items-center gap-2 pt-4 text-sm">
        <ShoppingBasket
          aria-hidden="true"
          className="text-base-content/60 size-4 shrink-0"
        />
        <span>
          {t("Pack of")} {item.multiples.toLocaleString(locale)} {item.unit}
        </span>
        {item.shoppingIgnore && (
          <span className="text-base-content/70 text-xs">
            {t("Excluded from shopping")}
          </span>
        )}
      </span>
    </span>
  )
}
