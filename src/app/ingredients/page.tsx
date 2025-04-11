"use client";
import { useState, useEffect, useRef } from "react";
import { api, type RouterOutputs } from "~/trpc/react";
import Image from "next/image";
import IngredientCard from "../_components/ingredientCard";
import IngredientForm from "../_components/ingredientForm";
import type { zIdType } from "~/types/generalZod";
import { PlusCircleIcon } from "@heroicons/react/24/outline";

type FoodItem = RouterOutputs["foodItems"]["getAllFoodItems"][number]

export default function FoodItems() {
    const modalRef = useRef<HTMLDialogElement>(null);
    const [editModalInitial, setEditModalInitial] = useState<{ initialData: FoodItem | undefined, id: zIdType | undefined, open: boolean }>({ initialData: undefined, id: undefined, open: false });
    const { data: getFoodItems, isLoading: getFoodItemsLoading } = api.foodItems.getAllFoodItems.useQuery();
    const deleteFoodItem = api.foodItems.deleteFoodItem.useMutation()
    const apiUtils = api.useUtils();


    useEffect(() => {
        if (editModalInitial.open) { 
            modalRef.current?.showModal()
        }
        else{
            modalRef.current?.close();
        }
    }, [editModalInitial, modalRef])

    const closeEditModal = () => {
        setEditModalInitial(state => ({ ...state, open: false }) )
    }

    const deleteAction = async (id: zIdType) => {
        closeEditModal()
        await deleteFoodItem.mutateAsync({ id });
        await apiUtils.foodItems.invalidate();
    }

    const AddButton = () => <div className="toast toast-end">
        <button onClick={() => setEditModalInitial({ initialData: undefined, id: undefined, open: true })} className="btn btn-circle btn-xl btn-soft">
            <PlusCircleIcon className="h-14 w-14" />
        </button>
    </div>

    if (getFoodItemsLoading) {
        return <div className="justify-self-center mt-20"><span className="loading loading-dots loading-xl"></span></div>
    }
    return (
        <>
            <div className="flex flex-col gap-3">
                <div className="container flex grow flex-row flex-wrap items-center justify-center gap-x-6 gap-y-2">
                    {getFoodItems?.map((item) => (
                        <div key={item.id} onClick={() => setEditModalInitial({ initialData:item, id: item.id, open:true })}>
                            <IngredientCard id={item.id} initialData={item} />
                        </div>
                    ))}
                </div>
            </div>

            <AddButton />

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