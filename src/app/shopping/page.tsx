"use client";
import { useEffect, useRef, useState } from "react";
import { api, type RouterOutputs } from "~/trpc/react";
import type { zIdType } from "~/types/generalZod";


export default function ShoppingPage() {
    const getItemsLeftToBuy = api.list.getItemsLeftToBuy.useQuery()

    return (
        <>
            {getItemsLeftToBuy.data?.map((mealData, index) => {
                return (
                    <div key={mealData.meal.id} className="border-2 border-black m-2 p-2 rounded-md">
                        {mealData.itemsLeftToBuy.map((item) => {
                            return (
                                <div key={item.foodItemId}>
                                    {item.foodItem.name} - {item.quantityPerServing * mealData.meal.recipe.servings} {item.foodItem.unit}
                                </div>
                            )
                        })}
                    </div>
                )
            }
            )}
        </>
    );
}