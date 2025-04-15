"use client";
import { formOptions } from "@tanstack/react-form";
import { useEffect, useMemo } from "react";
import { useAppForm } from "~/server/forms/forms";
import { api, type RouterInputs, type RouterOutputs } from "~/trpc/react";
import type { zIdType } from "~/types/generalZod";


type FoodItem = RouterOutputs["foodItems"]["getFoodItem"]
type CreateFoodItemRequest = RouterInputs["foodItems"]["createFoodItem"]


export default function IngredientForm(props:
    {
        id?: zIdType,
        initialData?: FoodItem,
        finishAction?: () => void,
        deleteAction?: (id:zIdType) => void
    }) {
    const hasNoId = (!props.id)
    const apiUtils = api.useUtils();

    const { data: item, isLoading: itemLoading } = api.foodItems.getFoodItem.useQuery({ id: props.id ?? "" }, { enabled: !hasNoId, initialData: props.initialData });
    const createFoodItem = api.foodItems.createFoodItem.useMutation();

    const initialData = {
        name: props.initialData?.name ?? "",
        details: props.initialData?.details ?? "",
        description: props.initialData?.description ?? "",
        unit: props.initialData?.unit ?? "",
        multiples: props.initialData?.multiples ?? 1,
    }

    const formOpts = formOptions({
        defaultValues: initialData,
        onSubmit: ({ value }: { value: CreateFoodItemRequest }) => {
            createFoodItem.mutate({ ...value, id: props.id }, {
                onSettled:  () => {
                    void apiUtils.foodItems.invalidate()
                    props.finishAction?.()
                }
            })            
        },
    })
    const form = useAppForm({
        ...formOpts
    })

    useEffect(() => {
        form.reset()
    },[form, props.id])

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault()
                e.stopPropagation()
                void form.handleSubmit()
            }}
        >
            <form.AppField name="name">
                {(field) => <field.TextField label="Item-Name" />}
            </form.AppField>
            <form.AppField name="details">
                {(field) => <field.TextField label="Details (e.g. raw, canned, frozen)" />}
            </form.AppField>
            <form.AppField name="description">
                {(field) => <field.TextField label="Description" />}
            </form.AppField>
            <form.AppField name="multiples">
                {(field) => <field.NumberField label="Buyable in packs of" min={0} step={0.1} />}
            </form.AppField>
            <form.AppField name="unit">
                {(field) => <field.TextField label="Unit" placeholder="Can, Bag, Pack, Unit, ..." />}
            </form.AppField>


            <form.AppForm>
                <form.SubscribeButton label="Submit" />
            </form.AppForm>
            {!hasNoId && props.deleteAction &&
                <form.AppForm>
                    <button className="btn btn-warning btn-xs btn-outline mt-2 absolute right-3" onClick={(e) => { e.preventDefault(); props.deleteAction!(props.id!) }}>delete</button>
                </form.AppForm>
            }
        </form>
    );
}
