"use client";
import { formOptions } from "@tanstack/react-form";
import { z } from "zod";
import { useAppForm } from "~/server/forms/forms";
import { api, type RouterInputs } from "~/trpc/react";
import { TrashIcon } from "@heroicons/react/24/outline";
import { zCreateRecipe, type zCreateRecipeType } from "~/types/validators";

type UpdateRecipeItem = RouterInputs["recipes"]["updateRecipeItem"];

export default function New() {
    const allFoodItems = api.foodItems.getAllFoodItems.useQuery();
    const createRecipe = api.recipes.createRecipe.useMutation();
    const trpc = api.useUtils();

    const formOpts = formOptions({
        defaultValues: {
            name: "",
            description: "",
            servings: 2,
            totalTimeMin: 20,
            instructions: "",
            recipeItems: [
                {
                    foodItemId: "",
                    quantityPerServing: 0,
                    details: "",
                },
            ],
        } as zCreateRecipeType,
        validators: {
            onChange: zCreateRecipe,
        },
        onSubmit: ({ value }: { value: zCreateRecipeType }) => {
            createRecipe.mutate(value, {
                onSettled: () => {
                    void trpc.recipes.invalidate();
                }
            })
        },
    });
    const form = useAppForm({
        ...formOpts,
    });

    return (
        <div className="bg-base-200 rounded-box border-base-300 max-w-3xl border p-4">
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    void form.handleSubmit();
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
                                                foodItemId: "",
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
    );
}
