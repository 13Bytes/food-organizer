"use client"
import { useI18n } from "~/i18n/client"
import { useRef, useState } from "react"
import { Check, Plus, Wheat, X } from "lucide-react"
import { api, type RouterOutputs } from "~/trpc/react"
import SearchBar from "../_components/searchbar"
import IngredientCard from "../_components/ingredientCard"
import IngredientForm from "../_components/ingredientForm"
import LoadingIndicator from "../_components/loadingIndicator"
import CategoryManager from "../_components/categoryManager"

type FoodItem = RouterOutputs["foodItems"]["getAllFoodItems"][number]
function matchesIngredient(
  item: Pick<FoodItem, "name" | "description" | "details">,
  search: string,
) {
  const term = search.trim().toLocaleLowerCase()
  return [item.name, item.description, item.details].some((value) =>
    value?.toLocaleLowerCase().includes(term),
  )
}

export default function FoodItems() {
  const { t } = useI18n()

  const modal = useRef<HTMLDialogElement>(null)
  const [search, setSearch] = useState("")
  // Store only exclusions, so newly created categories appear without resetting filters.
  const [excluded, setExcluded] = useState<string[]>([])
  const [editing, setEditing] = useState<{ key: number; item?: FoodItem }>({
    key: 0,
  })
  const ingredients = api.foodItems.getAllFoodItems.useQuery()
  const categories = api.categories.getAll.useQuery()
  const remove = api.foodItems.deleteFoodItem.useMutation()
  const utils = api.useUtils()
  const open = (item?: FoodItem) => {
    setEditing((previous) => ({ key: previous.key + 1, item }))
    modal.current?.showModal()
  }
  const displayed = (ingredients.data ?? []).filter(
    (item) =>
      matchesIngredient(item, search) &&
      !excluded.includes(item.categoryId ?? "uncategorized"),
  )
  const filters = [
    ...(categories.data ?? []),
    { id: "uncategorized", name: t("Uncategorized") },
  ]
  return (
    <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">
          {t("Ingredients")}
        </h1>
        <button className="btn btn-primary" onClick={() => open()}>
          <Plus className="size-4" aria-hidden="true" />
          {t("Add ingredient")}
        </button>
      </div>
      <div className="bg-base-100 border-base-300 mb-5 rounded-2xl border p-4">
        <div className="mb-3">
          <SearchBar
            label={t("Search ingredients")}
            placeholder={t("Search ingredients")}
            searchString={search}
            setSearchString={setSearch}
          />
        </div>
        <div
          role="group"
          aria-label={t("Ingredient category filters")}
          className="mb-4 flex flex-wrap gap-2"
        >
          {filters.map((category) => (
            <button
              type="button"
              key={category.id}
              aria-pressed={!excluded.includes(category.id)}
              className={`btn btn-sm h-auto max-w-full rounded-full py-2 [overflow-wrap:anywhere] ${excluded.includes(category.id) ? "btn-ghost border-base-300" : "btn-soft btn-primary"}`}
              onClick={() =>
                setExcluded((previous) =>
                  previous.includes(category.id)
                    ? previous.filter((id) => id !== category.id)
                    : [...previous, category.id],
                )
              }
            >
              {!excluded.includes(category.id) && (
                <Check className="size-3 shrink-0" aria-hidden="true" />
              )}
              {category.name}
            </button>
          ))}
          {excluded.length > 0 && (
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => setExcluded([])}
            >
              {t("Show all categories")}
            </button>
          )}
        </div>
        <CategoryManager />
      </div>
      {categories.error && (
        <p role="alert" className="mb-3">
          {t("Categories could not load.")}{" "}
          <button
            className="btn btn-sm"
            onClick={() => void categories.refetch()}
          >
            {t("Retry categories")}
          </button>
        </p>
      )}
      {ingredients.error && (
        <p role="alert" className="alert alert-error mb-3">
          {t("Ingredients could not load.")}{" "}
          <button
            className="btn btn-sm"
            onClick={() => void ingredients.refetch()}
          >
            {t("Retry")}
          </button>
        </p>
      )}
      {ingredients.isLoading && <LoadingIndicator />}
      {ingredients.data && displayed.length === 0 && (
        <div className="border-base-300 bg-base-100 rounded-2xl border p-8 text-center">
          <Wheat
            className="text-primary mx-auto mb-3 size-8"
            aria-hidden="true"
          />
          <p className="font-semibold">
            {ingredients.data.length
              ? t("No ingredients match these filters.")
              : t("Add your first ingredient to start building recipes.")}
          </p>
          {ingredients.data.length > 0 && (
            <button
              className="btn btn-soft btn-primary mt-3"
              onClick={() => {
                setSearch("")
                setExcluded([])
              }}
            >
              {t("Clear filters")}
            </button>
          )}
        </div>
      )}
      {ingredients.data && displayed.length > 0 && (
        <p role="status" className="text-base-content/70 mb-3 text-sm">
          {displayed.length === ingredients.data.length
            ? displayed.length
            : t("{count} of {total}", {
                count: displayed.length,
                total: ingredients.data.length,
              })}{" "}
          {ingredients.data.length === 1 ? t("ingredient") : t("ingredients")}
        </p>
      )}
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {displayed.map((item) => (
          <li key={item.id}>
            <button
              className="group focus-visible:outline-primary h-full w-full cursor-pointer rounded-2xl text-left focus-visible:outline-2"
              aria-label={t("Edit {name}", { name: item.name })}
              onClick={() => open(item)}
            >
              <IngredientCard initialData={item} />
            </button>
          </li>
        ))}
      </ul>
      <dialog
        ref={modal}
        className="modal"
        aria-label={editing.item ? t("Edit ingredient") : t("Add ingredient")}
      >
        <div className="modal-box">
          <button
            className="btn btn-sm btn-circle btn-ghost absolute top-2 right-2"
            aria-label={t("Close ingredient editor")}
            onClick={() => modal.current?.close()}
          >
            <X className="size-4" aria-hidden="true" />
          </button>
          {editing.key > 0 && (
            <IngredientForm
              key={editing.key}
              id={editing.item?.id}
              initialData={editing.item}
              finishAction={() => modal.current?.close()}
              deleteAction={async (id) => {
                await remove.mutateAsync({ id })
                await Promise.all([
                  utils.foodItems.invalidate(),
                  utils.list.invalidate(),
                ])
                modal.current?.close()
              }}
            />
          )}
        </div>
        <form method="dialog" className="modal-backdrop">
          <button>{t("Close")}</button>
        </form>
      </dialog>
    </div>
  )
}
