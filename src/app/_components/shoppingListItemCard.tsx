"use client"
import { useI18n } from "~/i18n/client"
import { Pencil } from "lucide-react"
import type { CustomListItems } from "~/server/api/routers/listRouter"
import { roundUnits, roundUnitsMultiples } from "../_utils/helper"
import type { AggregatedItem, RequiredItem } from "../shopping/page"

export function ShoppingListItemCard({
  aggItem,
  checkAll,
  checkSingle,
  pending = false,
  timeZone = "Europe/Berlin",
}: {
  aggItem: AggregatedItem
  checkAll: (item: AggregatedItem) => void
  checkSingle: (item: RequiredItem) => void
  pending?: boolean
  timeZone?: string
}) {
  const { locale, t } = useI18n()

  const totalQuantity = aggItem.items.reduce(
    (sum, item) => sum + item.quantity,
    0,
  )
  return (
    <li className="p-3 [overflow-wrap:anywhere] sm:p-4" aria-busy={pending}>
      <div className="flex items-center gap-2 sm:gap-3">
        <label className="-ml-2 flex size-11 shrink-0 cursor-pointer items-center justify-center">
          <input
            type="checkbox"
            checked={false}
            disabled={pending}
            className="checkbox checkbox-primary shrink-0"
            aria-label={t("Mark all {name} as bought", { name: aggItem.name })}
            onChange={() => checkAll(aggItem)}
          />
        </label>
        <div className="min-w-0 flex-1">
          <p className="font-semibold break-words">{aggItem.name}</p>
          {aggItem.details && (
            <p className="text-base-content/80 text-sm">{aggItem.details}</p>
          )}
        </div>
        <span className="text-primary max-w-[35%] text-right font-semibold tabular-nums">
          {roundUnitsMultiples(
            totalQuantity,
            2,
            aggItem.multiples,
          ).toLocaleString(locale)}{" "}
          {aggItem.unit}
        </span>
      </div>
      <details className="pl-11 sm:pl-12">
        <summary className="focus-visible:outline-primary text-base-content/70 cursor-pointer py-1 text-sm focus-visible:outline-2">
          {t(
            aggItem.items.length === 1
              ? "For 1 planned meal"
              : "For {count} planned meals",
            { count: aggItem.items.length },
          )}
        </summary>
        <div className="mt-2 space-y-3">
          {aggItem.items.map((item) => (
            <label
              key={`${item.id}-${item.mealId}`}
              className="flex min-h-10 cursor-pointer items-center gap-3 text-sm"
            >
              <input
                type="checkbox"
                checked={false}
                disabled={pending}
                className="checkbox checkbox-sm mt-1"
                aria-label={t(
                  item.requiredAt
                    ? "Mark {name} for {meal} on {date} as bought"
                    : "Mark {name} for {meal} as bought",
                  {
                    name: aggItem.name,
                    meal: item.meal,
                    date:
                      item.requiredAt?.toLocaleString(locale, {
                        timeZone,
                        dateStyle: "short",
                        timeStyle: "short",
                      }) ?? "",
                  },
                )}
                onChange={() => checkSingle(item)}
              />
              <span>
                {roundUnits(item.quantity, 2).toLocaleString(locale)}{" "}
                {aggItem.unit} {t("for")} {item.meal}
                {item.requiredAt && (
                  <span className="text-base-content/80 block text-xs">
                    {item.requiredAt.toLocaleString(locale, {
                      timeZone,
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                )}
              </span>
            </label>
          ))}
        </div>
      </details>
    </li>
  )
}

export function CustomItemShoppingListCard({
  item,
  check,
  edit,
  pending = false,
}: {
  item: CustomListItems[number]
  check: (id: string) => void
  edit?: () => void
  pending?: boolean
}) {
  const { locale, t } = useI18n()

  return (
    <li className="p-3 [overflow-wrap:anywhere] sm:p-4" aria-busy={pending}>
      <div className="flex items-center gap-2 sm:gap-3">
        <label className="-ml-2 flex size-11 shrink-0 cursor-pointer items-center justify-center">
          <input
            type="checkbox"
            checked={false}
            disabled={pending}
            className="checkbox checkbox-primary shrink-0"
            aria-label={t("Mark {name} as bought", { name: item.name })}
            onChange={() => check(item.id)}
          />
        </label>
        <div className="min-w-0 flex-1">
          <p className="font-semibold break-words">{item.name}</p>
          <p className="text-base-content/80 text-sm">
            {item.mealId
              ? t("Manually added") + " · " + item.details
              : item.details?.trim()
                ? item.details
                : t("Manually added")}
          </p>
        </div>
        <span className="text-primary max-w-[30%] text-right font-semibold tabular-nums">
          {roundUnits(item.quantity ?? 1, 2).toLocaleString(locale)} {item.unit}
        </span>
        {edit && (
          <button
            type="button"
            className="btn btn-ghost btn-circle text-base-content/70"
            disabled={pending}
            aria-label={t("Edit {name}", { name: item.name })}
            onClick={edit}
          >
            <Pencil aria-hidden="true" className="size-4" />
          </button>
        )}
      </div>
    </li>
  )
}
