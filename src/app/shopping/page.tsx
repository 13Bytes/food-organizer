"use client";
import { api, type RouterOutputs } from "~/trpc/react";
import type { zFoodItemType } from "~/types/validators";
import { CheckCircleIcon } from "@heroicons/react/24/outline";
import { roundUnits, roundUnitsMultiples } from "../_utils/helper";
import { useAutoAnimate } from '@formkit/auto-animate/react'
import LoadingIndicator from "../_components/loadingIndicator";
import AddButton from "../_components/addButton";
import { useEffect, useRef, useState } from "react";
import type { CustomListItems, ItemsToBuy, RecentlyBougtItems } from "~/server/api/routers/listRouter";
import CustomShoppingItemForm from "../_components/customShoppingItemForm";
import { ShoppingListItemCard, CustomItemShoppingListCard } from "../_components/shoppingListItemCard";
import BoughtItemComponent from "../_components/boughtItemComponent";
import type { RecentlyBoughtDynamic } from "~/server/redis";


export type RequiredItem = RouterOutputs["list"]["getItemsLeftToBuy"][number]
export type AggregatedItem = (zFoodItemType & { items: RequiredItem[] })

export default function ShoppingPage() {
  const [itemsLeftToBuy, setItemsLeftToBuy] = useState<ItemsToBuy>([])
  const getDynamicItemsLeftToBuyRequest = api.list.getDynamicItemsLeftToBuy.useSubscription(undefined, {
    onData(event) {
      console.warn("Items left to buy", event)
      setItemsLeftToBuy(event)
    }
  })
  const [recentlyBoughtItems, setRecentlyBoughtItems] = useState<RecentlyBoughtDynamic[]>([])
  const getDynamicRecentlyBoughtItemsRequest = api.list.getDynamicRecentlyBoughtItems.useSubscription(undefined, {
    onData(event) {
      setRecentlyBoughtItems(event)
    }
  })
  const [customShoppingItems, setCustomShoppingItems] = useState<CustomListItems>([])
  const getDynamicCustomItemsRequest = api.list.getDynamicCustomListItems.useSubscription(undefined, {
    onData(event) {
      setCustomShoppingItems(event)
    }
  })
  const uncheckedCustomItems = customShoppingItems.filter(item => !item.boughtAt);
  const checkedCustomItems = customShoppingItems.filter(item => !!item.boughtAt);

  const addBoughtItem = api.list.addBoughtItem.useMutation()
  const checkCustomListItem = api.list.checkCustomListItem.useMutation()
  const unCheckCustomListItem = api.list.unCheckCustomListItem.useMutation()
  const removeBoughtItem = api.list.removeBoughtItem.useMutation()

  const trpcUtils = api.useUtils()
  const modalRef = useRef<HTMLDialogElement>(null);
  const [toBuyListRef] = useAutoAnimate()
  const [recentlyBoughtListRef] = useAutoAnimate()

  const recipeItems = itemsLeftToBuy.reduce((acc: AggregatedItem[], item) => {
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

  const aggreatedItems = [...recipeItems, ...uncheckedCustomItems].sort((a, b) => {
    let catA: string;
    let catB: string;
    if ("items" in a) {
      catA = a.items[0]!.foodItem.category?.name ?? 'Uncategorized';
    }
    else {
      catA = a.category?.name ?? 'Uncategorized';
    }
    if ("items" in b) {
      catB = b.items[0]!.foodItem.category?.name ?? 'Uncategorized';
    }
    else {
      catB = b.category?.name ?? 'Uncategorized';
    }
    return catA.localeCompare(catB);
  });

  type RenderItem = Record<string, typeof aggreatedItems>

  const aggreatedItemsWithCat = aggreatedItems.reduce((acc, item) => {
    const uncategorizedKey = 'Uncategorized';
    let categoryName: string
    if ('items' in item) {
      categoryName = item.items[0]!.foodItem.category?.name ?? uncategorizedKey
    }
    else {
      categoryName = item.category?.name ?? uncategorizedKey
    }
    if (!(categoryName in acc)) {
      acc[categoryName] = [];
    }
    acc[categoryName]!.push(item);
    return acc
  }, {} as RenderItem);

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
  const checkCustomItem = async (id: string) => {
    checkCustomListItem.mutate({ id }, { onSettled: () => void trpcUtils.list.invalidate() })
  }
  const unCheckCustomItem = async (id: string) => {
    unCheckCustomListItem.mutate({ id }, { onSettled: () => void trpcUtils.list.invalidate() })
  }

  return (
    <>
      <div className="max-w-2xl mx-auto px-4">
        <h1 className="text-2xl font-bold mb-6">Shopping List</h1>

        {getDynamicItemsLeftToBuyRequest.status == 'connecting' &&
          <LoadingIndicator className="my-5" />
        }


        {getDynamicItemsLeftToBuyRequest.status == 'pending' && aggreatedItems.length === 0 && (
          <div className="text-center text-base-content/80 flex flex-col items-center gap-2">
            <CheckCircleIcon className="w-8 h-8" />
            <span className="font-semibold">You bought everything!</span>
          </div>
        )}

        {(aggreatedItems.length > 0) && (
          <ul ref={toBuyListRef} className="list bg-base-100 rounded-box border-none gap-y-1">
            {Object.entries(aggreatedItemsWithCat).map(([category, items]) => (
              <div key={category} className="py-2 border-base-300">
                <h2 className="text-lg font-semibold mb-2">{category}</h2>
                <div className="space-y-2">
                  {items.map(item => (
                    'items' in item ? (
                      <ShoppingListItemCard key={item.id} aggItem={item} checkAll={checkAll} checkSingle={checkSingle} />
                    ) : (
                      <CustomItemShoppingListCard key={item.id} item={item} check={checkCustomItem} />
                    )
                  ))}
                </div>
              </div>
            ))}
          </ul>
        )}

        {((recentlyBoughtItems && recentlyBoughtItems.length > 0) || (checkedCustomItems && checkedCustomItems.length > 0)) && (
          <div className="mt-12">
            <h2 className="text-xl font-semibold mb-4">Recently Bought Items</h2>
            <ul ref={recentlyBoughtListRef} className="list bg-base-100 rounded-box border-base-300 border">
              {recentlyBoughtItems.map(item => (
                <BoughtItemComponent
                  key={`${item.id}-${item.mealId}`}
                  itemId={item.id}
                  mainDescription={`${item.recipeItem.foodItem.name} - ${item.quantity} ${item.recipeItem.foodItem.unit}`}
                  secondRowDescription={item.meal.recipe.name}
                  datetime={item.meal.datetime}
                  onClick={handleRemoveBoughtItem}
                />
              ))}
              {checkedCustomItems.map(item => (
                <BoughtItemComponent
                  key={item.id}
                  itemId={item.id}
                  mainDescription={`${item.name}`}
                  datetime={item.boughtAt ?? undefined}
                  onClick={unCheckCustomItem}
                />
              ))}
            </ul>
          </div>
        )}

        <AddButton onClick={() => modalRef.current?.showModal()} />
      </div>

      <dialog ref={modalRef} className="modal">
        <div className="modal-box">
          <form method="dialog">
            <button className="btn btn-sm btn-circle btn-ghost absolute right-2 top-2">✕</button>
          </form>
          <h2 className="text-xl mb-4">Add custom Shopping-Item</h2>
          <CustomShoppingItemForm finishAction={() => modalRef.current?.close()} />
        </div>
        <form method="dialog" className="modal-backdrop">
          <button>close</button>
        </form>
      </dialog>
    </>
  );
}