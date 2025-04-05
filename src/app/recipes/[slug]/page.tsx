import Link from "next/link";
import Image from "next/image";

import { auth } from "~/server/auth";
import { api, HydrateClient } from "~/trpc/server";
import type { RouterOutputs } from "~/trpc/react";

type Recipe = RouterOutputs['recipes']['getRecipe'];

export default async function Page({ params }: {
    params: Promise<{ slug: string }>
}) {
    const { slug: id } = await params
    const recipe = await api.recipes.getRecipe({ id })

    return (
        <HydrateClient>
            <div className="container flex flex-col items-center justify-center gap-12">
                <h1 className="text-xl">{recipe.name}</h1>
                <p>{recipe.description}</p>
                <p>{recipe.servings} Persons</p>
            </div>
        </HydrateClient >
    )

}
