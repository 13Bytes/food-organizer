"use client";
import { PlusCircleIcon } from "@heroicons/react/24/outline";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { type RouterOutputs, api } from "~/trpc/react";

type Recipe = RouterOutputs['recipes']['getAllRecipes'];

function AddRecipeButton() {
    return (<div className="toast toast-end">
        <Link href="/recipes/new" className="btn btn-circle btn-xl btn-soft">
            <PlusCircleIcon className="h-14 w-14" />
        </Link>
    </div>
    )
}

export default function Home() {
    // const [recipes, setRecipes] = useState<Recipe>()
    const [searchString, setSearchString] = useState("")
    const recipes = api.recipes.getAllRecipes.useQuery().data
    const displayedRecipes = recipes?.filter((recipe) => {
        const search = searchString.toLowerCase()
        return recipe.name.toLowerCase().includes(search) || recipe.description.toLowerCase().includes(search)
    })
    if (recipes?.length === 0)
        return <><div className="mt-20 text-lg justify-self-center">No recipes found - create some!</div><AddRecipeButton /></>
    if (!recipes)
        return <div className="justify-self-center mt-20"><span className="loading loading-dots loading-xl"></span></div>
    else {
        return (
            <>
                <div className="flex grow flex-row justify-center md:justify-end">
                    <input
                        type="text"
                        placeholder="Search"
                        className="input"
                        value={searchString}
                        onChange={(e) => setSearchString(e.target.value)}
                    />
                </div>
                <div className="flex flex-col gap 3">
                    <div className="container flex grow flex-row items-center justify-center gap-12">
                        <ul>
                            {displayedRecipes?.map((recipe) => (
                                <li key={recipe.id} className="flex grow justify-between gap-x-6 py-2">
                                    <Link href={`/recipes/${recipe.id}`}>
                                        <div className="flex grow gap-x-4 bg-base-200 rounded-box border border-base-300 p-4">
                                            <div className="flex min-w-0 gap-x-4">
                                                <Image
                                                    src="https://img.daisyui.com/images/stock/photo-1534528741775-53994a69daeb.webp"
                                                    className="size-12 flex-none rounded-full bg-base-200"
                                                    alt="Image"
                                                    width={48}
                                                    height={48}
                                                />
                                            </div>
                                            <div className="min-w-0 flex-auto">
                                                <p className="text-sm/6 font-semibold text-base-content/95">{recipe.name}</p>
                                                <p className="mt-1 truncate text-xs/5 text-base-content/60">{recipe.description}</p>
                                            </div>
                                            <div className="hidden shrink-0 sm:flex sm:flex-col sm:items-end">
                                                <p className="text-sm/6 text-base-content/95">{recipe.totalTimeMin}min</p>
                                                <div className="mt-1 flex items-center gap-x-1.5">
                                                    <div className="inline-grid *:[grid-area:1/1]">
                                                        <div className="status status-success"></div>
                                                    </div> <p className="text-xs/5 text-base-content/60">This week</p>
                                                </div>
                                            </div>
                                        </div>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
                < AddRecipeButton />
            </>
        )
    }
}
