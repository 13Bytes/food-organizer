"use client";
import { useEffect, useRef, useState } from "react";
import { api, type RouterOutputs } from "~/trpc/react";
import type { zIdType } from "~/types/generalZod";
import AddButton from "../_components/addButton";
import IngredientCard from "../_components/ingredientCard";
import IngredientForm from "../_components/ingredientForm";
import LoadingIndicator from "../_components/loadingIndicator";

type FoodItem = RouterOutputs["foodItems"]["getAllFoodItems"][number]

export default function FoodItems() {
  const modalRef = useRef<HTMLDialogElement>(null);
  const [searchString, setSearchString] = useState("")
  const [editModalInitial, setEditModalInitial] = useState<{ initialData: FoodItem | undefined, id: zIdType | undefined, open: boolean }>({ initialData: undefined, id: undefined, open: false });
  const deleteFoodItem = api.foodItems.deleteFoodItem.useMutation()
  const apiUtils = api.useUtils();
  const { data: foodItems, isLoading: getFoodItemsLoading } = api.foodItems.getAllFoodItems.useQuery();
  const displayedFoodItems = foodItems?.filter((item) => {
    const search = searchString.toLowerCase()
    return item.name.toLowerCase().includes(search) ?? item.description?.toLowerCase().includes(search) ?? item.details?.toLowerCase().includes(search)
  })


  useEffect(() => {
    if (editModalInitial.open) {
      modalRef.current?.showModal()
    }
    else {
      modalRef.current?.close();
    }
  }, [editModalInitial, modalRef])

  const closeEditModal = () => {
    setEditModalInitial(state => ({ ...state, open: false }))
  }

  const deleteAction = async (id: zIdType) => {
    closeEditModal()
    deleteFoodItem.mutate({ id }, {
      onSettled: () => {
        void apiUtils.foodItems.invalidate()
      }
    })
  }

  if (getFoodItemsLoading) {
    return <LoadingIndicator />
  }
  return (
    <>
      <div className="flex grow flex-row justify-center md:justify-end mb-3 px-4">
        <input
          type="text"
          placeholder="Search"
          className="input"
          value={searchString}
          onChange={(e) => setSearchString(e.target.value)}
        />
      </div>
      <div className="flex flex-col">
        <div className="grid grid-cols-[repeat(auto-fill,15rem)] justify-center gap-x-6 gap-y-2">
          {displayedFoodItems?.map((item) => (
            <div
              key={item.id}
              className="cursor-pointer flex flex-col w-full h-full mt-auto self-stretch animate-in fade-in"
              onClick={() => setEditModalInitial({ initialData: item, id: item.id, open: true })}
            >
              <IngredientCard id={item.id} initialData={item} />
            </div>
          ))}
        </div>
      </div>

      <AddButton onClick={() => setEditModalInitial({ initialData: undefined, id: undefined, open: true })} />

      <dialog ref={modalRef} className="modal">
        <div className="modal-box">
          <form method="dialog">
            <button className="btn btn-sm btn-circle btn-ghost absolute right-2 top-2">✕</button>
          </form>
          <IngredientForm id={editModalInitial.id} initialData={editModalInitial.initialData} finishAction={closeEditModal} deleteAction={deleteAction} />
        </div>
        <form method="dialog" className="modal-backdrop">
          <button>close</button>
        </form>
      </dialog>
    </>
  );
}