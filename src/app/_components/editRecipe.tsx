"use client";
import { TrashIcon } from "@heroicons/react/24/outline";
import { formOptions } from "@tanstack/react-form";
import { useAppForm } from "~/server/forms/forms";
import { api, type RouterOutputs } from "~/trpc/react";
import type { zIdType } from "~/types/generalZod";
import { zCreateRecipe, type zCreateRecipeType } from "~/types/validators";
import LoadingIndicator from "./loadingIndicator";
import { useRouter } from 'next/navigation';

type UpdatedRecipe = RouterOutputs["recipes"]["updateRecipe"]
type CreatedRecipe = RouterOutputs["recipes"]["createRecipe"]


export default function EditRecipe(params: { id?: zIdType }) {
    const hasId = !!params.id
    const { data: recipe, isLoading } = api.recipes.getRecipe.useQuery({ id: params.id! }, { enabled: !!params.id });

    const allFoodItems = api.foodItems.getAllFoodItems.useQuery();
    const createRecipe = api.recipes.createRecipe.useMutation();
    const updateRecipe = api.recipes.updateRecipe.useMutation();
    const trpc = api.useUtils();
    const router = useRouter()

    const defaultValues: zCreateRecipeType = {
        name: recipe?.name ?? "",
        description: recipe?.description ?? "",
        servings: recipe?.servings ?? 2,
        totalTimeMin: recipe?.totalTimeMin ?? 20,
        instructions: recipe?.instructions ?? "",
        recipeItems: recipe?.recipeItems.map((item) => ({
            foodItemId: item.foodItem.id,
            quantityPerServing: item.quantityPerServing,
            details: item.details ?? "",
        })) ?? [{
            foodItemId: "fallback",
            quantityPerServing: 0,
            details: "",
        }]
    }

    // eslint-disable-next-line @typescript-eslint/no-duplicate-type-constituents
    const onSettled = (data: UpdatedRecipe | CreatedRecipe | undefined) => {
        if (data) {
            void trpc.recipes.invalidate();
            console.log("Router called", data.id )
            router.push(`/recipes/${data.id}`)
        }
    }

    const form = useAppForm({
        ...formOptions({
            defaultValues: defaultValues,
            validators: {
                onChange: zCreateRecipe,
            },
            onSubmit: async ({ value }: { value: zCreateRecipeType }) => {
                if (hasId) {
                    updateRecipe.mutate({ ...value, id: params.id! }, {
                        onSettled,
                    })
                }
                else {
                    createRecipe.mutate(value, {
                        onSettled,
                    })
                }
            },
        })
    });

    if (hasId && isLoading) return <LoadingIndicator />

    return (
        <div className="bg-base-200 rounded-box border-base-300 max-w-3xl border p-4">
            <form
                onSubmit={async (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    await form.handleSubmit();
                }}
            >
                <h1 className="mb-5 text-4xl">Recipe</h1>
                <form.AppField name="name">
                    {(field) => <field.TextField label="Name" />}
                </form.AppField>
                <form.AppField name="description">
                    {(field) => <field.TextField label="Description" />}
                </form.AppField>
                <form.AppField name="servings">
                    {(field) => (
                        <field.SliderField label="Number of Servings" min={1} max={10} />
                    )}
                </form.AppField>
                <form.AppField name="totalTimeMin">
                    {(field) => (
                        <field.NumberField label="Time of Preparation [min]" min={0} />
                    )}
                </form.AppField>

                <form.Field name="recipeItems" mode="array">
                    {(field) => (
                        <>
                            <div className="mt-12 overflow-x-auto">
                                <table className="table-sm table">
                                    <thead>
                                        <tr>
                                            <th>Name</th>
                                            <th>Amount</th>
                                            <th>Details</th>
                                            <th></th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {field.state.value.map((_, index) => (
                                            <tr key={index}>
                                                <td>
                                                    {allFoodItems.data != undefined && (
                                                        <form.AppField
                                                            name={`recipeItems[${index}].foodItemId`}
                                                        >
                                                            {(field) => (
                                                                <field.SelectorField
                                                                    defaultSelectionText="Select ingredient"
                                                                    options={allFoodItems.data.map((item) => ({
                                                                        id: item.id,
                                                                        label: `${item.name} (${item.details}) [${item.unit}]`,
                                                                    }))}
                                                                />
                                                            )}
                                                        </form.AppField>
                                                    )}
                                                    {allFoodItems.data == undefined && (
                                                        <div className="skeleton h-10 w-40"></div>
                                                    )}
                                                </td>
                                                <td>
                                                    <form.AppField
                                                        name={`recipeItems[${index}].quantityPerServing`}
                                                    >
                                                        {(field) => (
                                                            <field.NumberField min={0.1} step={0.1} />
                                                        )}
                                                    </form.AppField>
                                                </td>
                                                <td>
                                                    <form.AppField name={`recipeItems[${index}].details`}>
                                                        {(field) => <field.TextField />}
                                                    </form.AppField>
                                                </td>
                                                <th className="">
                                                    <button
                                                        className="btn btn-ghost btn-circle btn-warning btn-sm"
                                                        onClick={(e) => {
                                                            e.preventDefault();
                                                            field.removeValue(index);
                                                        }}
                                                    >
                                                        <TrashIcon className="h-6 w-6" />
                                                    </button>
                                                </th>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                <div className="flex justify-end">
                                    <button
                                        type="button"
                                        className="btn btn-outline ml-3"
                                        onClick={() =>
                                            field.pushValue({
                                                foodItemId: "fallback",
                                                quantityPerServing: 1,
                                                details: "",
                                            })
                                        }
                                    >
                                        Add Ingredient
                                    </button>
                                </div>
                            </div>
                        </>
                    )}
                </form.Field>

                <form.AppField name="instructions">
                    {(field) => <field.RichTextField label="Instructions" />}
                </form.AppField>
                <form.AppForm>
                    <form.SubscribeButton label="Submit" />
                </form.AppForm>
            </form>
        </div>
    )

}