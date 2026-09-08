"use client"
import Link from "next/link"
import { useState } from "react"
import { api } from "~/trpc/react"
import LoadingIndicator from "../_components/loadingIndicator"
import RecipeCard from "../_components/recipeCard"

export default function Recipes() {
  const [search, setSearch] = useState("")
  const [includeArchived, setIncludeArchived] = useState(false)
  const recipes = api.recipes.getAllRecipes.useQuery({ includeArchived })
  const archive = api.recipes.archiveRecipe.useMutation()
  const restore = api.recipes.restoreRecipe.useMutation()
  const duplicate = api.recipes.duplicateRecipe.useMutation()
  const utils = api.useUtils()
  const [error, setError] = useState<string>()
  const busy = archive.isPending || restore.isPending || duplicate.isPending
  const act = async (action: () => Promise<unknown>) => {
    setError(undefined)
    try {
      await action()
      await utils.recipes.invalidate()
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not update the recipe.",
      )
    }
  }
  const displayed = (recipes.data ?? []).filter((recipe) =>
    [recipe.name, recipe.description].some((value) =>
      value.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
    ),
  )
  return (
    <div className="mx-auto max-w-5xl px-4 pb-10">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Recipes</h1>
        <Link href="/recipes/new" className="btn btn-primary">
          Add recipe
        </Link>
      </div>
      <div className="mb-5 flex flex-wrap items-end gap-4">
        <label className="flex min-w-48 flex-1 flex-col gap-1">
          Search recipes
          <input
            type="search"
            className="input w-full"
            value={search}
            placeholder="Name or description"
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <label className="flex items-center gap-2 py-3">
          <input
            type="checkbox"
            className="checkbox checkbox-sm"
            checked={includeArchived}
            onChange={(event) => setIncludeArchived(event.target.checked)}
          />
          Include archived
        </label>
      </div>
      {(recipes.error ?? error) && (
        <div role="alert" className="alert alert-error mb-4">
          {error ?? "Recipes could not load."}
          {recipes.error && (
            <button
              className="btn btn-sm"
              onClick={() => void recipes.refetch()}
            >
              Retry
            </button>
          )}
        </div>
      )}
      {recipes.isLoading && <LoadingIndicator />}
      {recipes.data && displayed.length === 0 && (
        <p className="rounded-box bg-base-200 p-5">
          {recipes.data.length
            ? "No recipes match your search."
            : "Add your first recipe, then plan it as a meal."}
        </p>
      )}
      <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {displayed.map((recipe) => (
          <li key={recipe.id} className="min-w-0">
            <RecipeCard data={recipe} />
            <div className="mt-2 flex flex-wrap items-center gap-1">
              {recipe.archivedAt && (
                <span className="badge badge-neutral">Archived</span>
              )}
              <button
                className="btn btn-sm btn-ghost"
                disabled={busy}
                aria-label={`Duplicate ${recipe.name}`}
                onClick={() =>
                  void act(() => duplicate.mutateAsync({ id: recipe.id }))
                }
              >
                Duplicate
              </button>
              {recipe.archivedAt ? (
                <button
                  className="btn btn-sm btn-outline"
                  disabled={busy}
                  aria-label={`Restore ${recipe.name}`}
                  onClick={() =>
                    void act(() => restore.mutateAsync({ id: recipe.id }))
                  }
                >
                  Restore
                </button>
              ) : (
                <button
                  className="btn btn-sm btn-ghost"
                  disabled={busy}
                  aria-label={`Archive ${recipe.name}`}
                  onClick={() =>
                    void act(() => archive.mutateAsync({ id: recipe.id }))
                  }
                >
                  Archive
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
