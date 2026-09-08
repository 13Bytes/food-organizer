"use client"
import { useRef, useState } from "react"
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
          ? cause.message
          : "Could not update your list. Please retry.",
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
    const category =
      "items" in item ? item.items[0]?.foodItem.category : item.category
    const key = category?.id ?? "uncategorized"
    const group = groups.get(key) ?? {
      name: category?.name ?? "Uncategorized",
      items: [],
    }
    group.items.push(item)
    groups.set(key, group)
  }
  const purchased = list.data?.recentlyBought ?? []
  const checkedCustom = customItems.filter((item) => !!item.boughtAt)
  return (
    <div className="mx-auto max-w-3xl px-4 pb-10">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Shopping list</h1>
        <button className="btn btn-primary" onClick={() => openCustom()}>
          Add item
        </button>
      </div>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Starting date
          <input
            type="date"
            className="input w-44"
            value={startDate ?? list.data?.startDate ?? ""}
            onChange={(event) => setStartDate(event.target.value || undefined)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Planning range
          <select
            className="select w-36"
            value={days}
            onChange={(event) => setDays(Number(event.target.value))}
          >
            <option value={1}>1 day</option>
            <option value={7}>7 days</option>
            <option value={14}>14 days</option>
            <option value={21}>21 days</option>
          </select>
        </label>
        <button
          className="btn btn-outline"
          onClick={() => setStartDate(undefined)}
        >
          Today
        </button>
      </div>
      {list.data && (
        <p className="text-base-content/80 mb-2 text-sm">
          Meals from {list.data.startDate} through{" "}
          {addCalendarDays(list.data.startDate, list.data.days - 1)} ·{" "}
          {list.data.timeZone}
        </p>
      )}
      <div
        role="status"
        className="mb-4 flex flex-wrap items-center gap-2 text-sm"
      >
        <span>
          {changes.status === "pending"
            ? "Live updates connected"
            : "Live updates reconnecting · refreshing every 30 seconds"}
        </span>
        {list.isFetching && <span>Refreshing…</span>}
        <button
          className="btn btn-xs btn-ghost"
          disabled={list.isFetching}
          onClick={() => void list.refetch()}
        >
          Refresh
        </button>
      </div>
      {list.error && (
        <div role="alert" className="alert alert-error mb-4">
          {list.data
            ? "Showing your last loaded list. Updates could not be loaded."
            : "Could not load the shopping list."}
          <button className="btn btn-sm" onClick={() => void list.refetch()}>
            Retry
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
            Retry update
          </button>
        </div>
      )}
      {list.isLoading && <LoadingIndicator />}
      {list.data && groups.size === 0 && (
        <p className="rounded-box bg-base-200 p-5">
          Nothing left to buy for this range. Plan a meal or add an item.
        </p>
      )}
      <div className="space-y-6">
        {[...groups.entries()]
          .sort(([, a], [, b]) => a.name.localeCompare(b.name))
          .map(([key, group]) => (
            <section key={key}>
              <h2 className="mb-2 font-semibold">{group.name}</h2>
              <ul className="space-y-2">
                {group.items.map((item) =>
                  "items" in item ? (
                    <ShoppingListItemCard
                      key={item.id}
                      aggItem={item}
                      timeZone={list.data?.timeZone}
                      pending={pending}
                      checkAll={(aggregate) =>
                        void act(() =>
                          buy.mutateAsync({
                            items: aggregate.items.map((required) => ({
                              mealId: required.mealId,
                              recipeItemId: required.id,
                            })),
                          }),
                        )
                      }
                      checkSingle={(required) =>
                        void act(() =>
                          buy.mutateAsync({
                            items: [
                              {
                                mealId: required.mealId,
                                recipeItemId: required.id,
                              },
                            ],
                          }),
                        )
                      }
                    />
                  ) : (
                    <CustomItemShoppingListCard
                      key={item.id}
                      item={item}
                      pending={pending}
                      check={(id) =>
                        void act(() => checkCustom.mutateAsync({ id }))
                      }
                      edit={() => openCustom(item)}
                    />
                  ),
                )}
              </ul>
            </section>
          ))}
      </div>
      {(purchased.length > 0 || checkedCustom.length > 0) && (
        <section className="mt-8">
          <h2 className="mb-3 text-xl font-semibold">Purchased items</h2>
          <p className="mb-2 text-sm">
            Includes purchases for this range and the last 24 hours. Uncheck an
            item to return it to the list.
          </p>
          <ul className="divide-base-300 rounded-box border-base-300 divide-y border">
            {purchased.map((item) => (
              <BoughtItemComponent
                key={item.id}
                itemId={item.id}
                mainDescription={`${item.recipeItem.foodItem.name} · ${item.quantity} ${item.recipeItem.foodItem.unit}`}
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
                mainDescription={item.name}
                datetime={item.boughtAt ?? undefined}
                timeZone={list.data?.timeZone}
                pending={pending}
                onClick={(id) =>
                  void act(() => uncheckCustom.mutateAsync({ id }))
                }
                edit={() => openCustom(item)}
              />
            ))}
          </ul>
        </section>
      )}
      <dialog
        ref={modal}
        className="modal"
        aria-label={editing.item ? "Edit shopping item" : "Add shopping item"}
      >
        <div className="modal-box">
          <button
            type="button"
            className="btn btn-sm btn-circle btn-ghost absolute top-2 right-2"
            aria-label="Close item editor"
            onClick={() => modal.current?.close()}
          >
            ✕
          </button>
          <h2 className="mb-4 text-xl font-semibold">
            {editing.item ? "Edit shopping item" : "Add shopping item"}
          </h2>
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
        </div>
        <form method="dialog" className="modal-backdrop">
          <button>Close</button>
        </form>
      </dialog>
    </div>
  )
}
