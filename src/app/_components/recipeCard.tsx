import { useState, useEffect, useMemo } from "react";
import { api, type RouterOutputs } from "~/trpc/react";
import { DocumentTextIcon } from "@heroicons/react/24/outline";
import Image from "next/image";
import type { zIdType } from "~/types/generalZod";
import { randomUUID } from "crypto";
import { ChartPieIcon } from "@heroicons/react/24/outline";
import Link from "next/link";

type Recipe = RouterOutputs['recipes']['getAllRecipes'][number]

enum Status {
  Today = "Today",
  ThisWeek = "This Week",
  Other = "Not this week"
};

export default function RecipeCard(props: { data: Recipe }) {
  const recipe = props.data

  const status: Status = recipe.meals.some(meal =>
    meal.datetime.toDateString() === new Date().toDateString())
    ? Status.Today
    : recipe.meals.length > 0
      ? Status.ThisWeek
      : Status.Other

  return (
    <Link href={`/recipes/${recipe.id}`}>
      <div className="bg-base-200 rounded-box border border-base-300 p-4 flex flex-row gap-x-4">
        {/* <Image
          src="https://img.daisyui.com/images/stock/photo-1534528741775-53994a69daeb.webp"
          className="size-12 flex-none rounded-full bg-base-200"
          alt="Image"
          width={48}
          height={48}
        /> */}
        <DocumentTextIcon className="h-9 w-9 text-primary" />
        <div className="flex-auto">
          <p className="text-sm/6 font-semibold text-base-content/95">{recipe.name}</p>
          <p className="mt-1 truncate text-xs/5 text-base-content/60">{recipe.description}</p>
        </div>
        <div className="hidden shrink-0 sm:flex sm:flex-col sm:items-end">
          <p className="text-sm/6 text-base-content/95">{recipe.totalTimeMin}min</p>
          <div className="mt-1 flex items-center gap-x-1.5">
            <div className="inline-grid *:[grid-area:1/1]">
              {status === Status.Today && <div className="status status-success"></div>}
              {status === Status.ThisWeek && <div className="status status-info"></div>}
              {status === Status.Other && <div className="status status-neutral"></div>}
            </div>
            <p className="text-xs/5 text-base-content/60">{status}</p>
          </div>
        </div>
      </div>
    </Link>
  );
}
