"use client"
import { useI18n } from "~/i18n/client"
import { useRef, useState } from "react"
import Link from "~/app/_components/householdLink"
import {
  CalendarDays,
  CheckCheck,
  Plus,
  RefreshCw,
  ShoppingBasket,
  X,
} from "lucide-react"
import { errorMessage } from "../_components/requestState"
import { roundUnits } from "../_utils/helper"
import { addCalendarDays } from "~/lib/dates"
import { api, type RouterOutputs } from "~/trpc/react"
import BoughtItemComponent from "../_components/boughtItemComponent"
import CustomShoppingItemForm from "../_components/customShoppingItemForm"
import LoadingIndicator from "../_components/loadingIndicator"
import {
  CustomItemShoppingListCard,
  ShoppingListItemCard,
} from "../_components/shoppingListItemCard"

export type RequiredItem = RouterOutputs["list"]["getItemsLeftToBuy"][number]
export type AggregatedItem = RequiredItem["foodItem"] & {
  items: RequiredItem[]
}
type CustomItem =
  RouterOutputs["list"]["getShoppingList"]["customItems"][number]

export default function ShoppingPage() {
  const { locale, t } = useI18n()

  const [startDate, setStartDate] = useState<string>()
  const [days, setDays] = useState(7)
  const utils = api.useUtils()
  const list = api.list.getShoppingList.useQuery(
    { startDate, days },
    {
      refetchInterval: 30_000,
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
    },
  )
  const changes = api.list.getShoppingChanges.useSubscription(undefined, {
    onStarted: () => {
      void utils.list.getShoppingList.invalidate()
    },
    onData: () => {
      void utils.list.getShoppingList.invalidate()
    },
  })
  const buy = api.list.addBoughtItems.useMutation()
  const checkCustom = api.list.checkCustomListItem.useMutation()
  const uncheckCustom = api.list.unCheckCustomListItem.useMutation()
  const undo = api.list.removeBoughtItem.useMutation()
  const deleteCustom = api.list.deleteCustomListItem.useMutation()
  const [pending, setPending] = useState(false)
  const busy = useRef(false)
  const [error, setError] = useState<string>()
  const lastAction = useRef<(() => Promise<unknown>) | undefined>(undefined)
  const modal = useRef<HTMLDialogElement>(null)
  const [editing, setEditing] = useState<{ key: number; item?: CustomItem }>({
    key: 0,
  })
  const openCustom = (item?: CustomItem) => {
    setEditing((previous) => ({ key: previous.key + 1, item }))
    modal.current?.showModal()
  }
  const act = async (action: () => Promise<unknown>) => {
    if (busy.current) return
    busy.current = true
    setPending(true)
    setError(undefined)
    lastAction.current = action
    try {
      await action()
      await utils.list.invalidate()
      lastAction.current = undefined
    } catch (cause) {
      setError(
        cause instanceof Error
          ? errorMessage(cause, t)
          : t("Could not update your list. Please retry."),
      )
    } finally {
      busy.current = false
      setPending(false)
    }
  }
  const aggregated = new Map<string, AggregatedItem>()
  for (const item of list.data?.itemsToBuy ?? []) {
    const current = aggregated.get(item.foodItem.id)
    if (current) current.items.push(item)
    else aggregated.set(item.foodItem.id, { ...item.foodItem, items: [item] })
  }
  const groups = new Map<
    string,
    { name: string; items: (AggregatedItem | CustomItem)[] }
  >()
  const customItems = list.data?.customItems ?? []
  for (const item of [
    ...aggregated.values(),
    ...customItems.filter((item) => !item.boughtAt),
  ]) {
    const category = item.category
    const key = category?.id ?? "uncategorized"
    const group = groups.get(key) ?? {
      name: category?.name ?? t("Uncategorized"),
      items: [],
    }
    group.items.push(item)
    groups.set(key, group)
  }
  const purchased = list.data?.recentlyBought ?? []
  const checkedCustom = customItems.filter((item) => !!item.boughtAt)
  const remaining = aggregated.size + customItems.length - checkedCustom.length
  const bought = purchased.length + checkedCustom.length
  const buyItems = (items: RequiredItem[]) =>
    void act(() =>
      buy.mutateAsync({
        items: items.map(({ mealId, id }) => ({ mealId, recipeItemId: id })),
      }),
    )
  const formatDay = (day: string) =>
    new Date(day + "T12:00:00Z").toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    })
  return (
    <div className="mx-auto max-w-3xl px-4 pb-10 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">
          {t("Shopping list")}
        </h1>
        <button className="btn btn-primary" onClick={() => openCustom()}>
          <Plus aria-hidden="true" className="size-4" /> {t("Add item")}
        </button>
      </div>
      <section
        aria-label={t("Meal dates")}
        className="bg-base-100 border-base-300 mb-5 rounded-2xl border p-4"
      >
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <label className="col-span-2 min-w-0 text-sm font-medium sm:col-span-1">
            {t("Starting date")}
            <input
              type="date"
              className="input mt-1 flex w-full min-w-0"
              value={startDate ?? list.data?.startDate ?? ""}
              onChange={(event) =>
                setStartDate(event.target.value || undefined)
              }
            />
          </label>
          <label className="flex-auto text-sm font-medium">
            {t("Planning range")}
            <select
              className="select mt-1 flex w-full items-center"
              value={days}
              onChange={(event) => setDays(Number(event.target.value))}
            >
              {[1, 3, 7, 14, 21].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? t("day") : t("days")}
                </option>
              ))}
            </select>
          </label>
          <button
            className="btn btn-soft btn-primary"
            disabled={!startDate}
            onClick={() => setStartDate(undefined)}
          >
            {t("Today")}
          </button>
        </div>
        {list.data && (
          <p className="text-base-content/70 mt-3 flex items-center gap-2 text-sm">
            <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
            {t("Meals for")} {formatDay(list.data.startDate)}
            {list.data.days > 1 &&
              " – " +
                formatDay(
                  addCalendarDays(list.data.startDate, list.data.days - 1),
                )}{" "}
            · {list.data.timeZone}
          </p>
        )}
      </section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold" aria-live="polite">
          {list.data
            ? t("{count} left to buy", { count: remaining })
            : t("To buy")}
        </h2>
        <div
          role="status"
          className="text-base-content/70 flex items-center gap-2 text-sm"
        >
          <span
            className={`size-2 shrink-0 rounded-full ${changes.status === "pending" ? "bg-success" : "bg-warning"}`}
          />
          {changes.status === "pending"
            ? pending
              ? t("Saving…")
              : t("Live updates")
            : t("Reconnecting · refreshing every 30 seconds")}
          <button
            className="btn btn-sm btn-ghost btn-circle"
            disabled={list.isFetching}
            aria-label={t("Refresh shopping list")}
            onClick={() => void list.refetch()}
          >
            <RefreshCw
              aria-hidden="true"
              className={`size-4 ${list.isFetching ? "animate-spin" : ""}`}
            />
          </button>
        </div>
      </div>
      {list.error && (
        <div role="alert" className="alert alert-error mb-4">
          {list.data
            ? t("Showing your last loaded list. Updates could not be loaded.")
            : t("Could not load the shopping list.")}
          <button className="btn btn-sm" onClick={() => void list.refetch()}>
            {t("Retry")}
          </button>
        </div>
      )}
      {error && (
        <div role="alert" className="alert alert-error mb-4">
          {error}
          <button
            className="btn btn-sm"
            disabled={pending}
            onClick={() => {
              if (lastAction.current) void act(lastAction.current)
            }}
          >
            {t("Retry update")}
          </button>
        </div>
      )}
      {list.isLoading && <LoadingIndicator />}
      {list.data && groups.size === 0 && (
        <div className="border-base-300 bg-base-100 rounded-2xl border p-8 text-center">
          <ShoppingBasket
            className="text-primary mx-auto mb-3 size-8"
            aria-hidden="true"
          />
          <p className="text-lg font-semibold">{t("Nothing left to buy")}</p>
          <p className="text-base-content/70 mt-1 text-sm">
            {t(
              "Plan a meal to add its ingredients here, or add an item directly.",
            )}
          </p>
          <Link className="btn btn-soft btn-primary mt-4" href="/calendar">
            {t("Plan a meal")}
          </Link>
        </div>
      )}
      <div className="space-y-4">
        {[...groups.entries()]
          .sort(([, a], [, b]) => a.name.localeCompare(b.name))
          .map(([key, group]) => (
            <section
              key={key}
              className="bg-base-100 border-base-300 rounded-2xl border"
            >
              <h3 className="bg-primary/5 text-primary flex items-center gap-2 rounded-t-2xl px-4 py-3 text-sm font-semibold [overflow-wrap:anywhere]">
                {group.name}{" "}
                <span className="ml-auto tabular-nums">
                  {group.items.length}
                </span>
              </h3>
              <ul className="divide-base-300 divide-y">
                {group.items
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((item) =>
                    "items" in item ? (
                      <ShoppingListItemCard
                        key={item.id}
                        aggItem={item}
                        timeZone={list.data?.timeZone}
                        pending={pending}
                        checkAll={(aggregate) => buyItems(aggregate.items)}
                        checkSingle={(required) => buyItems([required])}
                      />
                    ) : (
                      <CustomItemShoppingListCard
                        key={item.id}
                        item={item}
                        pending={pending}
                        check={(id) =>
                          void act(() => checkCustom.mutateAsync({ id }))
                        }
                        edit={item.mealId ? undefined : () => openCustom(item)}
                      />
                    ),
                  )}
              </ul>
            </section>
          ))}
      </div>
      {bought > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 flex items-center gap-2 text-lg font-semibold">
            <CheckCheck className="text-primary size-5" aria-hidden="true" />
            {t("Purchased items ({count})", { count: bought })}
          </h2>
          <p className="text-base-content/70 mb-3 text-sm">
            {t(
              "Includes purchases for this range and the last 24 hours. Uncheck an item to return it to the list.",
            )}
          </p>
          <ul className="divide-base-300 bg-base-100 border-base-300 divide-y rounded-2xl border">
            {purchased.map((item) => (
              <BoughtItemComponent
                key={item.id}
                itemId={item.id}
                mainDescription={`${item.recipeItem.foodItem.name} · ${roundUnits(item.quantity, 2).toLocaleString(locale)} ${item.recipeItem.foodItem.unit}`}
                secondRowDescription={item.meal.recipe.name}
                datetime={item.createdAt}
                timeZone={list.data?.timeZone}
                pending={pending}
                onClick={(id) => void act(() => undo.mutateAsync({ id }))}
              />
            ))}
            {checkedCustom.map((item) => (
              <BoughtItemComponent
                key={item.id}
                itemId={item.id}
                mainDescription={`${item.name} · ${roundUnits(item.quantity ?? 1, 2).toLocaleString(locale)} ${item.unit ?? ""}`}
                secondRowDescription={item.details ?? undefined}
                datetime={item.boughtAt ?? undefined}
                timeZone={list.data?.timeZone}
                pending={pending}
                onClick={(id) =>
                  void act(() => uncheckCustom.mutateAsync({ id }))
                }
                edit={item.mealId ? undefined : () => openCustom(item)}
              />
            ))}
          </ul>
        </section>
      )}
      <dialog
        ref={modal}
        className="modal"
        aria-label={
          editing.item ? t("Edit shopping item") : t("Add shopping item")
        }
      >
        <div className="modal-box">
          <button
            type="button"
            className="btn btn-sm btn-circle btn-ghost absolute top-2 right-2"
            aria-label={t("Close item editor")}
            onClick={() => modal.current?.close()}
          >
            <X className="size-4" aria-hidden="true" />
          </button>
          <h2 className="mb-4 text-xl font-semibold">
            {editing.item ? t("Edit shopping item") : t("Add shopping item")}
          </h2>
          {editing.key > 0 && (
            <CustomShoppingItemForm
              key={editing.key}
              id={editing.item?.id}
              initialData={
                editing.item
                  ? {
                      ...editing.item,
                      quantity: editing.item.quantity ?? undefined,
                      details: editing.item.details ?? undefined,
                      unit: editing.item.unit ?? undefined,
                    }
                  : undefined
              }
              finishAction={() => modal.current?.close()}
              deleteAction={async (id) => {
                await deleteCustom.mutateAsync({ id })
                await utils.list.invalidate()
                modal.current?.close()
              }}
            />
          )}
        </div>
        <form method="dialog" className="modal-backdrop">
          <button>{t("Close")}</button>
        </form>
      </dialog>
    </div>
  )
}
