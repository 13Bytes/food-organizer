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
    <div className="grid h-full gap-x-6 py-2 grid-cols-3 bg-base-200 rounded-box border border-base-300 p-4 items-start justify-start auto-rows-[1fr]">
      <div className="col-span-2">
        <p className="text-sm/6 font-bold text-base-content/95">{item?.name}</p>
      </div>
      <div className="tooltip col-span-1 bg-neutral-content/50 rounded-2xl px-2" data-tip={item?.category?.name}>
          <p className="text-sm/6 text-base-content/95 truncate">{item?.category?.name}</p>
      </div>
      <div className="col-span-2">
          <p className="text-sm/6 text-base-content/95 truncate">{item?.details}</p>
      </div>
      <div className="flex flex-row items-center col-span-1">
        <ChartPieIcon className="h-4 w-4 base-content/95" />
        <p className="text-sm/6 text-base-content/95">{item?.multiples}</p>
        <p className="text-sm/6 text-base-content/95">{item?.unit}</p>
      </div>
      <div className="col-span-3">
        <p className="truncate text-xs/5 text-base-content/60">{item?.description}</p>
      </div>
    </div>
  );
}
