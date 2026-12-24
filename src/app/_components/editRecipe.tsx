"use client"
import { Plus, Trash2, X } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useMemo, useRef, useState } from "react"
import { useAppForm } from "~/server/forms/forms"
import { api, type RouterOutputs } from "~/trpc/react"
import { zCreateRecipe, type zCreateRecipeType } from "~/types/validators"
import type { EditorHandle } from "./editor"
import IngredientForm from "./ingredientForm"
import LoadingIndicator from "./loadingIndicator"
import { FormError, RequestError } from "./requestState"

type Recipe = RouterOutputs["recipes"]["getRecipe"]
export default function EditRecipe({ id }: { id?: string }) {
  const recipe = api.recipes.getRecipe.useQuery(
    { id: id ?? "" },
    { enabled: !!id },
  )
  if (id && recipe.isError)
    return <RequestError error={recipe.error} retry={() => recipe.refetch()} />
  if (id && !recipe.data) return <LoadingIndicator />
  return <RecipeForm key={id ?? "new"} recipe={recipe.data} />
}

function RecipeForm({ recipe }: { recipe?: Recipe }) {
  const allFoodItems = api.foodItems.getAllFoodItems.useQuery()
  const options = useMemo(
    () =>
      (allFoodItems.data ?? []).map((i) => ({
        id: i.id,
        label: `${i.name}${i.details ? ` (${i.details})` : ""}${i.unit ? ` [${i.unit}]` : ""}`,
      })),
    [allFoodItems.data],
  )
  const createRecipe = api.recipes.createRecipe.useMutation()
  const updateRecipe = api.recipes.updateRecipe.useMutation()
  const utils = api.useUtils()
  const router = useRouter()
  const editor = useRef<EditorHandle>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const [ingredientFormKey, setIngredientFormKey] = useState(0)
  const [error, setError] = useState<unknown>(null)
  const defaults: zCreateRecipeType = {
    name: recipe?.name ?? "",
    description: recipe?.description ?? "",
    image: recipe?.image ?? "",
    servings: recipe?.servings ?? 2,
    totalTimeMin: recipe?.totalTimeMin ?? 20,
    instructions: recipe?.instructions ?? "",
    recipeItems:
      recipe?.recipeItems.map((item) => ({
        id: item.id,
        foodItemId: item.foodItemId,
        quantity: item.quantity,
        details: item.details ?? "",
      })) ?? [],
  }
  const form = useAppForm({
    defaultValues: defaults,
    validators: { onChange: zCreateRecipe },
    onSubmit: async ({ value }) => {
      setError(null)
      try {
        const draft = {
          ...value,
          instructions: (await editor.current?.read()) ?? value.instructions,
        }
        const saved = recipe
          ? await updateRecipe.mutateAsync({ ...draft, id: recipe.id })
          : await createRecipe.mutateAsync(draft)
        await Promise.all([
          utils.recipes.invalidate(),
          utils.list.invalidate(),
          utils.meals.invalidate(),
        ])
        form.reset(draft)
        router.push(`/recipes/${saved.id}`)
        router.refresh()
      } catch (cause) {
        setError(cause)
      }
    },
  })
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (form.state.isDirty) event.preventDefault()
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [form])
  return (
    <div className="mx-auto max-w-3xl px-4 pb-10">
      <h1 className="mb-6 text-3xl font-bold">
        {recipe ? "Edit recipe" : "Create a recipe"}
      </h1>
      <form
        className="space-y-5 [&_.input]:min-w-0 [&_[role=combobox]]:max-w-full"
        onSubmit={(e) => {
          e.preventDefault()
          void form.handleSubmit()
        }}
      >
        <section className="border-base-300 bg-base-100 rounded-2xl border px-4 py-2 sm:px-6">
          <h2 className="mt-3 text-xl font-semibold">Recipe details</h2>
          <form.AppField name="name">
            {(field) => <field.TextField label="Recipe name" />}
          </form.AppField>
          <form.AppField name="description">
            {(field) => <field.TextField label="Short description" />}
          </form.AppField>
          <form.AppField name="image">
            {(field) => (
              <field.TextField
                label="Cover image URL"
                placeholder="Optional HTTPS image link"
              />
            )}
          </form.AppField>
          <div className="grid grid-cols-1 sm:grid-cols-2 sm:gap-4">
            <form.AppField name="servings">
              {(field) => (
                <field.NumberField label="Servings" min={1} max={100} />
              )}
            </form.AppField>
            <form.AppField name="totalTimeMin">
              {(field) => (
                <field.NumberField
                  label="Total time (minutes)"
                  min={0}
                  max={10080}
                  step={1}
                />
              )}
            </form.AppField>
          </div>
        </section>
        <form.Field name="recipeItems" mode="array">
          {(field) => (
            <section className="border-base-300 bg-base-100 rounded-2xl border p-4 sm:p-6">
              <h2 className="text-xl font-semibold">Ingredients</h2>
              <p className="text-base-content/75 mb-3 text-sm">
                Enter quantities for the number of servings above.
              </p>
              <ul className="space-y-3">
                {field.state.value.map((item, index) => (
                  <li
                    key={item.id ?? index}
                    className="bg-base-200 rounded-xl px-3 py-1"
                  >
                    <div className="grid grid-cols-1 gap-0 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] sm:gap-3">
                      <form.AppField name={`recipeItems[${index}].foodItemId`}>
                        {(f) => (
                          <f.SelectorFieldAutocomplete
                            label="Ingredient"
                            defaultSelectionText="Choose an ingredient"
                            options={options}
                          />
                        )}
                      </form.AppField>
                      <form.AppField name={`recipeItems[${index}].quantity`}>
                        {(f) => (
                          <f.NumberField label="Quantity" min={0} step={0.01} />
                        )}
                      </form.AppField>
                    </div>
                    <form.AppField name={`recipeItems[${index}].details`}>
                      {(f) => (
                        <f.TextField
                          label="Preparation note"
                          placeholder="Optional, e.g. finely chopped"
                        />
                      )}
                    </form.AppField>
                    <button
                      type="button"
                      className="btn btn-ghost text-error"
                      aria-label={`Remove ingredient ${index + 1}`}
                      onClick={() => field.removeValue(index)}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                      Remove ingredient
                    </button>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() =>
                    field.pushValue({
                      foodItemId: "fallback",
                      quantity: 1,
                      details: "",
                    })
                  }
                  disabled={field.state.value.length >= 200}
                >
                  <Plus size={16} aria-hidden="true" />
                  Add ingredient
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={field.state.value.length >= 200}
                  onClick={() => {
                    setIngredientFormKey((n) => n + 1)
                    dialog.current?.showModal()
                  }}
                >
                  Create a new ingredient
                </button>
              </div>
              {allFoodItems.isError && (
                <RequestError
                  error={allFoodItems.error}
                  retry={() => allFoodItems.refetch()}
                />
              )}
            </section>
          )}
        </form.Field>
        <section className="border-base-300 bg-base-100 rounded-2xl border px-4 py-2 sm:px-6">
          <form.AppField name="instructions">
            {(field) => (
              <field.RichTextField
                editorRef={editor}
                label="Cooking instructions"
              />
            )}
          </form.AppField>
        </section>
        <FormError error={error} />
        <div className="flex gap-3">
          <form.AppForm>
            <form.SubscribeButton label="Save recipe" />
          </form.AppForm>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              if (
                !form.state.isDirty ||
                window.confirm("Discard your unsaved recipe changes?")
              )
                router.push(recipe ? `/recipes/${recipe.id}` : "/recipes")
            }}
          >
            Cancel
          </button>
        </div>
      </form>
      <dialog ref={dialog} aria-label="Create an ingredient" className="modal">
        <div className="modal-box">
          <button
            type="button"
            className="btn btn-ghost btn-circle float-right"
            aria-label="Close dialog"
            onClick={() => dialog.current?.close()}
          >
            <X size={18} aria-hidden="true" />
          </button>
          <IngredientForm
            key={ingredientFormKey}
            finishAction={({ id }) => {
              const index = form.state.values.recipeItems.findIndex(
                (item) => item.foodItemId === "fallback",
              )
              if (index >= 0)
                form.setFieldValue(`recipeItems[${index}].foodItemId`, id)
              else
                form.pushFieldValue("recipeItems", {
                  foodItemId: id,
                  quantity: 1,
                  details: "",
                })
              dialog.current?.close()
            }}
          />
        </div>
        <form method="dialog" className="modal-backdrop">
          <button>Close ingredient dialog</button>
        </form>
      </dialog>
    </div>
  )
}
