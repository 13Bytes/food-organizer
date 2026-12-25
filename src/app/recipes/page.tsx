"use client"
import { useI18n } from "~/i18n/client"
import { recipeTags } from "~/lib/recipeTags"

import { Archive, ArchiveRestore, BookOpen, Copy, Plus } from "lucide-react"
import Link from "~/app/_components/householdLink"
import { useHouseholdId } from "../_components/householdLink"
import { useState } from "react"
import { api, type RouterOutputs } from "~/trpc/react"
import LoadingIndicator from "../_components/loadingIndicator"
import RecipeCard from "../_components/recipeCard"
import { FormError, RequestError } from "../_components/requestState"
import SearchBar from "../_components/searchbar"

type Recipe = RouterOutputs["recipes"]["getAllRecipes"][number]
type Change = "archive" | "restore" | "duplicate"

export default function Recipes() {
  const { t } = useI18n()

  const activeGroup = useHouseholdId()
  const [search, setSearch] = useState("")
  const [includeArchived, setIncludeArchived] = useState(false)
  const [quick, setQuick] = useState(false)
  const [planned, setPlanned] = useState(false)
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  const recipes = api.recipes.getAllRecipes.useQuery({
    includeArchived,
    includeIngredients: true,
  })
  const archive = api.recipes.archiveRecipe.useMutation()
  const restore = api.recipes.restoreRecipe.useMutation()
  const duplicate = api.recipes.duplicateRecipe.useMutation()
  const utils = api.useUtils()
  const [error, setError] = useState<unknown>()
  const [pending, setPending] = useState<string>()
  const [notice, setNotice] = useState<{
    action: Change
    id: string
    name: string
  }>()

  async function change(action: Change, recipe: Pick<Recipe, "id" | "name">) {
    setPending(recipe.id)
    setError(undefined)
    setNotice(undefined)
    try {
      const result = await { archive, restore, duplicate }[action].mutateAsync({
        id: recipe.id,
      })
      if (
        action === "duplicate" &&
        result.groupId &&
        activeGroup &&
        activeGroup !== result.groupId
      ) {
        window.location.assign(
          "/h/" + result.groupId + "/recipes/" + result.id + "/edit",
        )
        return
      }
      setNotice({
        action,
        id: result.id,
        name: action === "duplicate" ? result.name : recipe.name,
      })
      await utils.recipes.invalidate()
    } catch (cause) {
      setError(cause)
    } finally {
      setPending(undefined)
    }
  }

  const words = search.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean)
  // Keep active filters removable even if the last matching recipe is archived.
  const tags = recipeTags(
    [
      ...selectedTags,
      ...(recipes.data ?? []).map((recipe) => recipe.tags),
    ].join(","),
  ).sort((a, b) => a.localeCompare(b))
  const displayed = (recipes.data ?? []).filter((recipe) => {
    if (selectedTags.length) {
      const keys = recipeTags(recipe.tags).map((tag) => tag.toLowerCase())
      if (!selectedTags.every((tag) => keys.includes(tag.toLowerCase())))
        return false
    }
    if (planned && !recipe.meals.length) return false
    if (quick && (!recipe.totalTimeMin || recipe.totalTimeMin > 30))
      return false
    if (!words.length) return true
    const text = [
      recipe.name,
      recipe.description,
      recipe.tags,
      ...(recipe.recipeItems
        ? recipe.recipeItems.map((item) => item.foodItem.name)
        : []),
    ]
      .join(" ")
      .toLocaleLowerCase()
    return words.every((word) => text.includes(word))
  })
  return (
    <div className="mx-auto max-w-6xl px-4 pb-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">{t("Recipes")}</h1>
        <Link href="/recipes/new" className="btn btn-primary">
          <Plus size={18} aria-hidden="true" />
          {t("Add recipe")}
        </Link>
      </div>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="min-w-0 grow basis-80">
          <SearchBar
            searchString={search}
            setSearchString={setSearch}
            label={t("Search recipes")}
            placeholder={t("Search recipes, ingredients or tags")}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            className={quick ? "btn btn-primary" : "btn bg-base-100"}
            aria-pressed={quick}
            onClick={() => setQuick(!quick)}
          >
            {t("30 min or less")}
          </button>
          <button
            className={planned ? "btn btn-primary" : "btn bg-base-100"}
            aria-pressed={planned}
            onClick={() => setPlanned(!planned)}
          >
            {t("Planned · next 7 days")}
          </button>
          <label className="flex cursor-pointer items-center gap-2 py-2 text-sm sm:pl-2">
            <input
              type="checkbox"
              className="checkbox checkbox-primary checkbox-sm"
              checked={includeArchived}
              onChange={(event) => setIncludeArchived(event.target.checked)}
            />
            {t("Include archived")}
          </label>
        </div>
      </div>
      {tags.length > 0 && (
        <fieldset className="mb-5">
          <legend className="mb-2 text-sm font-medium">
            {t("Match all selected tags")}
          </legend>
          <div className="flex flex-wrap gap-2">
            {tags.map((tag) => {
              const selected = selectedTags.includes(tag)
              return (
                <button
                  key={tag}
                  aria-pressed={selected}
                  className={`btn btn-sm h-auto min-h-9 rounded-full py-1 wrap-anywhere ${selected ? "btn-primary" : "bg-base-100"}`}
                  onClick={() =>
                    setSelectedTags(
                      selected
                        ? selectedTags.filter((item) => item !== tag)
                        : [...selectedTags, tag],
                    )
                  }
                >
                  {tag}
                </button>
              )
            })}
            {selectedTags.length > 0 && (
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setSelectedTags([])}
              >
                {t("Clear tags")}
              </button>
            )}
          </div>
        </fieldset>
      )}
      {recipes.error && (
        <RequestError error={recipes.error} retry={() => recipes.refetch()} />
      )}
      <FormError error={error} />
      {notice && (
        <div
          role="status"
          className="bg-primary/10 mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-2 text-sm"
        >
          <span className="wrap-anywhere">
            {notice.action === "archive"
              ? t("Archived")
              : notice.action === "restore"
                ? t("Restored")
                : t("Created")}{" "}
            “{notice.name}”.
          </span>
          {notice.action === "duplicate" ? (
            <Link
              className="btn btn-sm btn-ghost"
              href={`/recipes/${notice.id}/edit`}
            >
              {t("Edit copy")}
            </Link>
          ) : (
            <button
              disabled={!!pending}
              className="btn btn-sm btn-ghost"
              onClick={() =>
                void change(
                  notice.action === "archive" ? "restore" : "archive",
                  notice,
                )
              }
            >
              {t("Undo")}
            </button>
          )}
        </div>
      )}
      {recipes.isLoading && <LoadingIndicator />}
      {recipes.data && displayed.length === 0 && (
        <div className="border-base-300 bg-base-100 rounded-2xl border px-4 py-12 text-center">
          <BookOpen
            className="text-primary mx-auto mb-4"
            size={36}
            aria-hidden="true"
          />
          {recipes.data.length ? (
            <>
              <p role="status" className="font-semibold">
                {t("No recipes match these filters.")}
              </p>
              <button
                className="btn btn-ghost mt-3"
                onClick={() => {
                  setSearch("")
                  setQuick(false)
                  setPlanned(false)
                  setSelectedTags([])
                }}
              >
                {t("Clear filters")}
              </button>
            </>
          ) : (
            <>
              <h2 className="text-xl font-semibold">
                {t("Start your recipe collection")}
              </h2>
              <p className="text-base-content/75 mt-2">
                {t(
                  "Save a favourite meal to use in your calendar and shopping list.",
                )}
              </p>
              <Link href="/recipes/new" className="btn btn-primary mt-5">
                {t("Create a recipe")}
              </Link>
            </>
          )}
        </div>
      )}
      <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {displayed.map((recipe) => (
          <li
            key={recipe.id}
            aria-busy={pending === recipe.id}
            className="border-base-300 bg-base-100 hover:border-primary/60 flex min-w-0 flex-col rounded-2xl border transition-colors"
          >
            <RecipeCard data={recipe} />
            {recipe.shared ? (
              <span className="badge badge-outline mx-4 mb-3">
                {t("Shared with you")}
              </span>
            ) : (
              <div className="border-base-300/75 flex flex-wrap items-center justify-end gap-1 border-t px-2 py-1">
                <button
                  className="btn btn-ghost btn-sm min-h-10"
                  disabled={!!pending}
                  aria-label={t("Duplicate {name}", { name: recipe.name })}
                  onClick={() => void change("duplicate", recipe)}
                >
                  <Copy size={15} aria-hidden="true" />
                  {t("Duplicate")}
                </button>
                <button
                  className="btn btn-ghost btn-sm min-h-10"
                  disabled={!!pending}
                  aria-label={t(
                    recipe.archivedAt ? "Restore {name}" : "Archive {name}",
                    { name: recipe.name },
                  )}
                  onClick={() =>
                    void change(
                      recipe.archivedAt ? "restore" : "archive",
                      recipe,
                    )
                  }
                >
                  {recipe.archivedAt ? (
                    <>
                      <ArchiveRestore size={15} aria-hidden="true" />
                      {t("Restore")}
                    </>
                  ) : (
                    <>
                      <Archive size={15} aria-hidden="true" />
                      {t("Archive")}
                    </>
                  )}
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
