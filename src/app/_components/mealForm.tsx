"use client";
import { formOptions } from "@tanstack/react-form";
import { useEffect, useMemo } from "react";
import { useAppForm } from "~/server/forms/forms";
import { api, type RouterInputs, type RouterOutputs } from "~/trpc/react";
import type { zIdType } from "~/types/generalZod";
import { zUpsertMeal } from "~/types/validators";


type Meal = RouterOutputs["meals"]["getNextMeals"][number]
type CreateMealRequest = RouterInputs["meals"]["upsertMeal"]


export default function MealForm(props:
    {
        id?: zIdType,
        initialData?: Meal,
        finishAction?: () => void,
        deleteAction?: (id: zIdType) => void
    }) {
    const hasNoId = (!props.id)
    const apiUtils = api.useUtils();

    const createMeal = api.meals.upsertMeal.useMutation();
    const allRecipes = api.recipes.getAllRecipes.useQuery();

    const initialData = {
        servings: props.initialData?.servings ?? 2,
        datetime: props.initialData?.datetime ?? new Date(),
        recipeId: props.initialData?.recipeId ?? "fallback",
    }

    const formOpts = formOptions({
        defaultValues: initialData,
        validators: {
            onChange: zUpsertMeal,
        },
        onSubmit: ({ value }: { value: CreateMealRequest }) => {
            createMeal.mutate({ ...value, id: props.id }, {
                onSettled: () => {
                    void apiUtils.meals.invalidate()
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
    }, [form, props.id])

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault()
                e.stopPropagation()
                void form.handleSubmit()
            }}
        >
            <form.AppField name="datetime">
                {(field) => <field.DateTimeField label="Date and Time" />}
            </form.AppField>
            {allRecipes.data == undefined && (
                <div className="skeleton h-10 w-40"></div>
            )}
            {allRecipes.data != undefined && (
                <form.AppField name="recipeId">
                    {(field) => <field.SelectorField defaultSelectionText="Select Recipe"
                        options={allRecipes.data.map((item) => ({
                            id: item.id,
                            label: `${item.name}`,
                        }))} />}
                </form.AppField>
            )}
            <form.AppField name="servings">
                {(field) => <field.SliderField label="Servings" min={0} step={1} max={20} />}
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
