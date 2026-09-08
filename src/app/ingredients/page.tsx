"use client"
import { useRef, useState } from "react"
import { api, type RouterOutputs } from "~/trpc/react"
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
    { id: "uncategorized", name: "Uncategorized" },
  ]
  return (
    <div className="mx-auto max-w-6xl px-4 pb-10">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Ingredients</h1>
        <button className="btn btn-primary" onClick={() => open()}>
          Add ingredient
        </button>
      </div>
      <label className="mb-4 flex max-w-md flex-col gap-1">
        Search ingredients
        <input
          className="input w-full"
          type="search"
          value={search}
          placeholder="Name, details, or description"
          onChange={(event) => setSearch(event.target.value)}
        />
      </label>
      <div
        aria-label="Ingredient category filters"
        className="mb-4 flex flex-wrap gap-2"
      >
        {filters.map((category) => (
          <button
            type="button"
            key={category.id}
            aria-pressed={!excluded.includes(category.id)}
            className={`btn btn-sm ${excluded.includes(category.id) ? "btn-outline" : "btn-primary"}`}
            onClick={() =>
              setExcluded((previous) =>
                previous.includes(category.id)
                  ? previous.filter((id) => id !== category.id)
                  : [...previous, category.id],
              )
            }
          >
            {category.name}
          </button>
        ))}
        {excluded.length > 0 && (
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => setExcluded([])}
          >
            Show all categories
          </button>
        )}
      </div>
      <CategoryManager />
      {categories.error && (
        <p role="alert" className="mb-3">
          Categories could not load.{" "}
          <button
            className="btn btn-sm"
            onClick={() => void categories.refetch()}
          >
            Retry categories
          </button>
        </p>
      )}
      {ingredients.error && (
        <p role="alert" className="alert alert-error mb-3">
          Ingredients could not load.{" "}
          <button
            className="btn btn-sm"
            onClick={() => void ingredients.refetch()}
          >
            Retry
          </button>
        </p>
      )}
      {ingredients.isLoading && <LoadingIndicator />}
      {ingredients.data && displayed.length === 0 && (
        <p className="rounded-box bg-base-200 p-5">
          {ingredients.data.length
            ? "No ingredients match these filters."
            : "Add your first ingredient to start building recipes."}
        </p>
      )}
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {displayed.map((item) => (
          <li key={item.id}>
            <button
              className="rounded-box focus-visible:outline-primary h-full w-full text-left focus-visible:outline-2"
              aria-label={`Edit ${item.name}`}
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
        aria-label={editing.item ? "Edit ingredient" : "Add ingredient"}
      >
        <div className="modal-box">
          <button
            className="btn btn-sm btn-circle btn-ghost absolute top-2 right-2"
            aria-label="Close ingredient editor"
            onClick={() => modal.current?.close()}
          >
            ✕
          </button>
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
        </div>
        <form method="dialog" className="modal-backdrop">
          <button>Close</button>
        </form>
      </dialog>
    </div>
  )
}
