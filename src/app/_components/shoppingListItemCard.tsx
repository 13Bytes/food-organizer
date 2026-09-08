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
  const totalQuantity = aggItem.items.reduce(
    (sum, item) => sum + item.quantity,
    0,
  )
  return (
    <li
      className="rounded-box border-base-300 border p-3 sm:p-4"
      aria-busy={pending}
    >
      <div className="flex items-center gap-3">
        <input
          type="checkbox"
          checked={false}
          disabled={pending}
          className="checkbox checkbox-primary shrink-0"
          aria-label={`Mark all ${aggItem.name} as bought`}
          onChange={() => checkAll(aggItem)}
        />
        <div className="min-w-0 flex-1">
          <p className="font-semibold break-words">{aggItem.name}</p>
          {aggItem.details && (
            <p className="text-base-content/80 text-sm">{aggItem.details}</p>
          )}
        </div>
        <span className="shrink-0 font-medium">
          {roundUnitsMultiples(totalQuantity, 2, aggItem.multiples)}{" "}
          {aggItem.unit}
        </span>
      </div>
      <details className="mt-3 pl-9">
        <summary className="focus-visible:outline-primary cursor-pointer text-sm focus-visible:outline-2">
          For {aggItem.items.length} planned{" "}
          {aggItem.items.length === 1 ? "meal" : "meals"}
        </summary>
        <div className="mt-2 space-y-3">
          {aggItem.items.map((item) => (
            <label
              key={`${item.id}-${item.mealId}`}
              className="flex items-start gap-3 text-sm"
            >
              <input
                type="checkbox"
                checked={false}
                disabled={pending}
                className="checkbox checkbox-sm mt-1"
                aria-label={`Mark ${aggItem.name} for ${item.meal}${item.requiredAt ? ` on ${item.requiredAt.toLocaleString(undefined, { timeZone, dateStyle: "short", timeStyle: "short" })}` : ""} as bought`}
                onChange={() => checkSingle(item)}
              />
              <span>
                {roundUnits(item.quantity, 2)} {aggItem.unit} for {item.meal}
                {item.requiredAt && (
                  <span className="text-base-content/80 block text-xs">
                    {item.requiredAt.toLocaleString(undefined, {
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
  return (
    <li
      className="rounded-box border-base-300 border p-3 sm:p-4"
      aria-busy={pending}
    >
      <div className="flex items-center gap-3">
        <input
          type="checkbox"
          checked={false}
          disabled={pending}
          className="checkbox checkbox-primary shrink-0"
          aria-label={`Mark ${item.name} as bought`}
          onChange={() => check(item.id)}
        />
        <div className="min-w-0 flex-1">
          <p className="font-semibold break-words">{item.name}</p>
          <p className="text-base-content/80 text-sm">
            {item.details ?? "Manually added"}
          </p>
        </div>
        <span>
          {roundUnits(item.quantity ?? 1, 2)} {item.unit}
        </span>
        {edit && (
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            disabled={pending}
            aria-label={`Edit ${item.name}`}
            onClick={edit}
          >
            Edit
          </button>
        )}
      </div>
    </li>
  )
}
