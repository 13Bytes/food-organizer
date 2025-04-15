"use client";
import { formOptions } from "@tanstack/react-form";
import Image from "next/image";
import { z } from 'zod'
import { RecipeItemSelector } from "~/app/_components/recipeItemSelector";
import { useAppForm } from "~/server/forms/forms";


export default function New() {

    const recipeSchema = z.object({
        name: z.string().min(3, { message: "Name is required" }),
        servings: z.number().min(1, { message: "Number of servings must be at least one" }),
    })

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
                    unit: "",
                    details: ""
                }
            ]
        },
        validators: {
            onChange: recipeSchema,
        },
        onSubmit: ({ value }) => {
            alert(JSON.stringify(value, null, 2))
        },
    })
    const form = useAppForm({
        ...formOpts
    })

    return (
        <div className="bg-base-200 rounded-box border border-base-300 p-4">
            <form
                onSubmit={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    void form.handleSubmit()
                }}
            >
                <h1 className="text-4xl mb-5">Recipe</h1>
                <form.AppField name="name">
                    {(field) => <field.TextField label="Name" />}
                </form.AppField>
                <form.AppField name="description">
                    {(field) => <field.TextField label="Description" />}
                </form.AppField>
                <form.AppField name="servings">
                    {(field) => <field.SliderField label="Number of Servings" min={1} max={10} />}
                </form.AppField>
                <form.AppField name="totalTimeMin">
                    {(field) => <field.NumberField label="Time of Preparation [min]" min={0} />}
                </form.AppField>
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
