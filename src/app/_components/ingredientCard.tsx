"use client";
import { useState, useEffect, useMemo } from "react";
import { api, type RouterOutputs } from "~/trpc/react";
import Image from "next/image";
import type { zIdType } from "~/types/generalZod";
import { randomUUID } from "crypto";
import { ChartPieIcon } from "@heroicons/react/24/outline";

type FoodItem = RouterOutputs["foodItems"]["getFoodItem"]


export default function IngredientCard(props: { id?: zIdType, initialData?: FoodItem }) {
    const hasNoId = (!props.id)

    const { data: item, isLoading: itemLoading } = api.foodItems.getFoodItem.useQuery({ id: props.id ?? "" }, { enabled: !hasNoId, initialData: props.initialData });
    const createFoodItem = api.foodItems.createFoodItem.useMutation();


    return (
        <div className="grid gap-x-6 py-2 grid-cols-2  bg-base-200 rounded-box border border-base-300 p-4">
            <div className="">
                <p className="text-sm/6 font-semibold text-base-content/95">{item?.name}</p>
            </div>
            <div className="">
                <p className="text-sm/6 text-base-content/95">{item?.details}</p>
            </div>
            <div className="flex felx-row items-center">
                <p className="text-sm/6 text-base-content/95">{item?.multiples}</p>
                <ChartPieIcon className="h-4 w-4" />
            </div>
            <div className="">
                <p className="text-sm/6 text-base-content/95">{item?.unit}</p>
            </div>
            <div className="col-span-2">
                <p className="truncate text-xs/5 text-base-content/60">{item?.description}</p>
            </div>
        </div>
    );
}
