"use client";
import { useState, useEffect } from "react";
import { api } from "~/trpc/react";
import Image from "next/image";
import IngredientCard from "../_components/ingredientCard";
import IngredientForm from "../_components/ingredientForm";


export default function FoodItems() {

    const { data: getFoodItems, isLoading: getFoodItemsLoading } = api.foodItems.getAllFoodItems.useQuery();
    const createFoodItem = api.foodItems.createFoodItem.useMutation();
    if (getFoodItemsLoading) {
        return <p>Loading...</p>;
    }
    return (
        <>
            <div className="flex flex-col gap 3">
                <div className="container flex grow flex-row flex-wrap items-center justify-center gap-x-6 gap-y-2">
                    {getFoodItems?.map((item) => (
                        <IngredientCard key={item.id} id={item.id} initialData={item}  />
                    ))}
                </div>
            </div>
            <IngredientForm id={getFoodItems?.[0]?.id} initialData={getFoodItems?.[0]} />
        </>
    );
}
