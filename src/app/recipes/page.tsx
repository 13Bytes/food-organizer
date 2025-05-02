"use client";
import { PlusCircleIcon } from "@heroicons/react/24/outline";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { type RouterOutputs, api } from "~/trpc/react";
import AddButton from "../_components/addButton";
import { useRouter } from 'next/navigation'
import LoadingIndicator from "../_components/loadingIndicator";
import RecipeCard from "../_components/recipeCard";

type Recipe = RouterOutputs['recipes']['getAllRecipes'];

export default function Home() {
    const router = useRouter()
    // const [recipes, setRecipes] = useState<Recipe>()
    const [searchString, setSearchString] = useState("")
    const recipes = api.recipes.getAllRecipes.useQuery().data
    const displayedRecipes = recipes?.filter((recipe) => {
        const search = searchString.toLowerCase()
        return recipe.name.toLowerCase().includes(search) || recipe.description.toLowerCase().includes(search)
    })
    const AddRecipeButton = () => <AddButton onClick={() => { router.push("/recipes/new") }} />


    if (recipes?.length === 0)
      return <><div className="mt-20 text-lg justify-self-center px-4">No recipes found - create some!</div><AddRecipeButton /></>
    if (!recipes)
        return <LoadingIndicator />
    else {
        return (
            <>
            <div className="flex grow flex-row justify-center md:justify-end mb-3 px-4">
                    <input
                        type="text"
                        placeholder="Search"
                        className="input"
                        value={searchString}
                        onChange={(e) => setSearchString(e.target.value)}
                    />
                </div>
                    <div className="flex flex-row items-center justify-center gap-x-6 gap-y-4 flex-wrap">
                            {displayedRecipes?.map((recipe) => (
                                <RecipeCard key={recipe.id} data={recipe} />
                            ))}
                    </div>
                < AddRecipeButton />
            </>
        )
    }
}
