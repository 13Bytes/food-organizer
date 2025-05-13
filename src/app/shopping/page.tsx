"use client";
import { api, type RouterOutputs } from "~/trpc/react";
import type { zFoodItemType } from "~/types/validators";
import { CheckCircleIcon } from "@heroicons/react/24/outline";
import { roundUnits, roundUnitsMultiples } from "../_utils/helper";
import { useAutoAnimate } from '@formkit/auto-animate/react'
import LoadingIndicator from "../_components/loadingIndicator";
import AddButton from "../_components/addButton";
import { useEffect, useRef, useState } from "react";
import type { ItemsToBuy, RecentlyBougtItems } from "~/server/api/routers/listRouter";


type RequiredItem = RouterOutputs["list"]["getItemsLeftToBuy"][number]
type AggregatedItem = (zFoodItemType & { items: RequiredItem[] })

export default function ShoppingPage() {
  const [itemsLeftToBuy, setItemsLeftToBuy] = useState<ItemsToBuy>([])
  const getDynamicItemsLeftToBuyRequest = api.list.getDynamicItemsLeftToBuy.useSubscription(undefined, {
    onData(event) {
      setItemsLeftToBuy(event)
    }
  })
  const [recentlyBoughtItems, setRecentlyBoughtItems] = useState<RecentlyBougtItems>([])
  const getDynamicRecentlyBoughtItemsRequest = api.list.getDynamicRecentlyBoughtItems.useSubscription(undefined, {
    onData(event) {
      setRecentlyBoughtItems(event)
    }
  })

  const addBoughtItem = api.list.addBoughtItem.useMutation()
  const removeBoughtItem = api.list.removeBoughtItem.useMutation()

  const trpcUtils = api.useUtils()
  const modalRef = useRef<HTMLDialogElement>(null);
  const [toBuyListRef] = useAutoAnimate()
  const [recentlyBoughtListRef] = useAutoAnimate()

  const aggregatedItems = itemsLeftToBuy.reduce((acc: AggregatedItem[], item) => {
    const existingItem = acc.find(i => i.name === item.foodItem.name && i.unit === item.foodItem.unit);
    if (existingItem) {
      existingItem.items.push(item)
    } else {
      acc.push({
        ...item.foodItem,
        description: item.foodItem.description ?? undefined,
        details: item.foodItem.details ?? undefined,
        items: [item]
      });
    }
    return acc;
  }, []) ?? [];

  const handleRemoveBoughtItem = async (id: string) => {
    await removeBoughtItem.mutateAsync({ id });
    await trpcUtils.list.invalidate();
  };

  const checkAll = async (aggrItem: AggregatedItem) => {
    await Promise.all(aggrItem.items.map(item => addBoughtItem.mutateAsync({
      recipeItemId: item.id,
      mealId: item.mealId,
    }))).finally(() => {
      void trpcUtils.list.invalidate();
    })
  }
  const checkSingle = async (item: RequiredItem) => {
    addBoughtItem.mutate({
      recipeItemId: item.id,
      mealId: item.mealId,
    }, { onSettled: () => void trpcUtils.list.invalidate() })
  }

  return (
    <>
      <div className="max-w-2xl mx-auto px-4">
        <h1 className="text-2xl font-bold mb-6">Shopping List</h1>

        { getDynamicItemsLeftToBuyRequest.status == 'connecting' &&
          <LoadingIndicator />
        }

        {getDynamicItemsLeftToBuyRequest.status == 'idle' && aggregatedItems.length === 0 && (
          <div className="text-center text-base-content/80 flex flex-col items-center gap-2">
            <CheckCircleIcon className="w-8 h-8" />
            <span className="font-semibold">You bought everything!</span>
          </div>
        )}

        {aggregatedItems.length > 0 && (
          <ul ref={toBuyListRef} className="list bg-base-100 rounded-box border-none gap-y-1">
            {aggregatedItems.map((item, index) => {
              const totalQuantity = item.items.reduce((acc, curr) => acc + curr.quantity, 0)
              return (
                <li key={item.id} className="w-full @container rounded-box relative gap-4 p-4 border border-base-300">
                  <div className="grid grid-flow-row-dense w-full grid-cols-9 items-center gap-2">

                    <div className="col-span-1">
                      <input type="checkbox"
                        className="checkbox sm:checkbox-xl xs:checkbox-lg checkbox-md checkbox-primary"
                        onClick={() => checkAll(item)}
                      />
                    </div>

                    <div className="font-bold text-xl @md:col-span-4 col-span-6 truncate" title={item.name}>
                      {item.name}
                    </div>

                    <div className="space-y-2 @md:col-span-3 col-span-9">
                      {item.items.map(i =>
                        <div key={`${i.id}-${i.mealId}`} className="flex items-center gap-2">
                          <input type="checkbox"
                            className="checkbox checkbox-sm"
                            onClick={() => checkSingle(i)}
                          />
                          <div className="truncate" title={`${roundUnits(i.quantity, 2)} ${item.unit} for ${i.meal}`}>
                            {roundUnits(i.quantity, 2)} {item.unit} for {i.meal}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="text-xl font-light col-span-1">{roundUnitsMultiples(totalQuantity, 2, item.multiples)} {item.unit}</div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}

        {recentlyBoughtItems && recentlyBoughtItems.length > 0 && (
          <div className="mt-12">
            <h2 className="text-xl font-semibold mb-4">Recently Bought Items</h2>
            <ul ref={recentlyBoughtListRef} className="list bg-base-100 rounded-box border-base-300 border">
              {recentlyBoughtItems.map(item => (
                <li key={`${item.id}-${item.meal.id}`} className="list-row flex w-full">
                  <div className="grid w-full grid-cols-9 items-center gap-2">
                    <div className="col-span-1">
                      <input type="checkbox"
                        defaultChecked={true}
                        className="checkbox checkbox-secondary"
                        onClick={() => handleRemoveBoughtItem(item.id)}
                      />
                    </div>
                    <div className="font-semibold text-md text-base-content/80 col-span-4 truncate">
                      {item.recipeItem.foodItem.name} - {item.quantity} {item.recipeItem.foodItem.unit}
                    </div>
                    <div className="space-y-2 col-span-2 text-base-content/80">
                      <span className="font-semibold">{item.meal.recipe.name}</span>
                    </div>
                    <div className="space-y-2 col-span-2 text-base-content/80">
                      <span className="font-light">{item.meal.datetime.toLocaleString()}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* <AddButton onClick={() => modalRef.current?.showModal()} /> */}
      </div>

      <dialog ref={modalRef} className="modal">
        <div className="modal-box">
          <form method="dialog">
            <button className="btn btn-sm btn-circle btn-ghost absolute right-2 top-2">✕</button>
          </form>
          #TODO
        </div>
        <form method="dialog" className="modal-backdrop">
          <button>close</button>
        </form>
      </dialog>
    </>
  );
}