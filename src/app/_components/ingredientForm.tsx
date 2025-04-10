"use client";
import { useState, useEffect, useMemo } from "react";
import { api, type RouterInputs, type RouterOutputs } from "~/trpc/react";
import Image from "next/image";
import type { zIdType } from "~/types/generalZod";
import { randomUUID } from "crypto";
import { ChartPieIcon } from "@heroicons/react/24/outline";
import { formOptions } from "@tanstack/react-form";
import { useAppForm } from "~/server/forms/forms";
import { zFoodItem } from "~/types/validators";
import { z } from "zod";


type FoodItem = RouterOutputs["foodItems"]["getFoodItem"]
type CreateFoodItemRequest = RouterInputs["foodItems"]["createFoodItem"]


export default function IngredientForm(props: { id?: zIdType, initialData?: FoodItem }) {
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
    console.log("initialData", props.id)

    const formOpts = formOptions({
        defaultValues: initialData,
        onSubmit: async ({ value }: { value: CreateFoodItemRequest }) => {
            await createFoodItem.mutateAsync({...value, id: props.id});
            void apiUtils.foodItems.invalidate()
        },
    })
    const form = useAppForm({
        ...formOpts
    })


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
                {(field) => <field.NumberField label="Buyable in packs of" min={0} />}
            </form.AppField>
            <form.AppField name="unit">
                {(field) => <field.TextField label="Unit" placeholder="Can, Bag, Pack, Unit, ..." />}
            </form.AppField>


            <form.AppForm>
                <form.SubscribeButton label="Submit" />
            </form.AppForm>
        </form>
    );
}
