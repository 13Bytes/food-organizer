"use client";
import { useRouter } from 'next/navigation';
import { useState } from "react";
import { api } from "~/trpc/react";
import AddButton from "../_components/addButton";
import LoadingIndicator from "../_components/loadingIndicator";
import RecipeCard from "../_components/recipeCard";
import SearchBar from "../_components/searchbar";

export default function Home() {
  const router = useRouter()
  const [searchString, setSearchString] = useState("")
  const recipes = api.recipes.getAllRecipes.useQuery().data
  const displayedRecipes = recipes?.filter((recipe) => {
    const search = searchString.toLowerCase()
    return recipe.name.toLowerCase().includes(search) || recipe.description.toLowerCase().includes(search)
  })
  const AddRecipeButton = () => <AddButton onClick={() => { router.push("/recipes/new") }} />


  if (!recipes)
    return <LoadingIndicator />
  if (recipes?.length === 0)
    return <>
      <div className="mt-20 text-lg justify-self-center px-4">
        No recipes found - create some!
      </div>
      <AddRecipeButton />
    </>
  else {
    return (
      <>
        <div className="flex grow flex-row justify-center md:justify-end mb-3 px-4">
          <SearchBar searchString={searchString} setSearchString={setSearchString} />
        </div>
        <div className="flex flex-row items-center justify-center gap-x-6 gap-y-4 flex-wrap animate-in fade-in">
          {displayedRecipes?.map((recipe) => (
            <RecipeCard key={recipe.id} data={recipe} />
          ))}
        </div>
        < AddRecipeButton />
      </>
    )
  }
}
