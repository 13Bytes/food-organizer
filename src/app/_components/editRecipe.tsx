"use client"
import { useI18n } from "~/i18n/client"
import { recipeTags } from "~/lib/recipeTags"
import RecipeTagInput from "./recipeTagInput"
import { House, ImagePlus, Plus, Trash2, X } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useMemo, useRef, useState } from "react"
import { useAppForm } from "~/server/forms/forms"
import { api, type RouterOutputs } from "~/trpc/react"
import { zCreateRecipe, type zCreateRecipeType } from "~/types/validators"
import type { EditorHandle } from "./editor"
import { recipeImageTypes, uploadRecipeImage } from "./uploadRecipeImage"
import IngredientForm from "./ingredientForm"
import LoadingIndicator from "./loadingIndicator"
import { FormError, RequestError } from "./requestState"

import { useHouseholdId } from "./householdLink"
import { matchDraftIngredient } from "~/lib/ingredientKey"

type Food = RouterOutputs["foodItems"]["getAllFoodItems"][number]
export type RecipeDraft = {
  values: zCreateRecipeType
  foods: Map<string, Food>
  shareWith: string[]
  dirty: boolean
  previousHousehold: string
}
type Destination = {
  owner: string
  defaultId: string
  active: string
  groups: { id: string; name: string }[]
  draft?: RecipeDraft
  change: (owner: string, draft: RecipeDraft) => void
}

function restoreDraft(draft: RecipeDraft, catalog: Food[]) {
  return {
    ...draft.values,
    recipeItems: draft.values.recipeItems.map((item) => {
      const source = draft.foods.get(item.foodItemId)
      if (!source) return item
      const local = matchDraftIngredient(source, catalog)
      return { ...item, foodItemId: local?.id ?? "missing-" + source.id }
    }),
  }
}

type Recipe = RouterOutputs["recipes"]["getRecipe"]
export default function EditRecipe({
  id,
  destination,
}: {
  id?: string
  destination?: Destination
}) {
  const allFoodItems = api.foodItems.getAllFoodItems.useQuery()
  const recipe = api.recipes.getRecipe.useQuery(
    { id: id ?? "" },
    { enabled: !!id },
  )
  if (destination?.draft?.values.recipeItems.length && !allFoodItems.data) {
    if (allFoodItems.isError)
      return (
        <RequestError
          error={allFoodItems.error}
          retry={() => allFoodItems.refetch()}
        />
      )
    return <LoadingIndicator />
  }
  if (id && recipe.isError)
    return <RequestError error={recipe.error} retry={() => recipe.refetch()} />
  if (id && !recipe.data) return <LoadingIndicator />
  if (recipe.data?.readOnly)
    return (
      <RequestError
        error={new Error("Read-only recipe")}
        retry={() => window.history.back()}
      />
    )
  return (
    <RecipeForm
      allFoodItems={allFoodItems}
      destination={destination}
      key={id ?? "new"}
      recipe={recipe.data}
    />
  )
}

function RecipeForm({
  allFoodItems,
  recipe,
  destination,
}: {
  allFoodItems: {
    data: Food[] | undefined
    isError: boolean
    error: unknown
    refetch: () => Promise<unknown>
  }
  recipe?: Recipe
  destination?: Destination
}) {
  const owner = useHouseholdId()
  const [shareWith, setShareWith] = useState<string[]>(
    destination?.draft?.shareWith ?? [],
  )
  const [switching, setSwitching] = useState(false)
  const carried = useRef(destination?.draft?.dirty ?? false)
  const [initial] = useState(() =>
    destination?.draft
      ? restoreDraft(destination.draft, allFoodItems.data ?? [])
      : undefined,
  )
  const { t } = useI18n()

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
  const coverInput = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [coverError, setCoverError] = useState<string>()
  const dialog = useRef<HTMLDialogElement>(null)
  const [ingredientFormKey, setIngredientFormKey] = useState(0)
  const [error, setError] = useState<unknown>(null)
  const defaults: zCreateRecipeType = {
    name: recipe?.name ?? "",
    tags: recipeTags(recipe?.tags).join(", "),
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
    defaultValues: initial ?? defaults,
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
          : await createRecipe.mutateAsync({
              ...draft,
              shareWith,
              saveInCurrent:
                destination && destination.owner !== destination.defaultId,
              previousHousehold: destination?.draft?.previousHousehold,
            })
        await Promise.all([
          utils.recipes.invalidate(),
          utils.list.invalidate(),
          utils.meals.invalidate(),
        ])
        carried.current = false
        form.reset(draft)
        if (destination) {
          const target = shareWith.includes(destination.active)
            ? destination.active
            : destination.owner
          window.location.assign("/h/" + target + "/recipes/" + saved.id)
          return
        }
        router.push((owner ? "/h/" + owner : "") + "/recipes/" + saved.id)
        router.refresh()
      } catch (cause) {
        setError(cause)
      }
    },
  })
  async function changeOwner(next: string) {
    if (!destination || next === destination.owner) return
    setSwitching(true)
    setError(null)
    try {
      const instructions = await editor.current?.read()
      const values = form.state.values
      const foods = new Map<string, Food>()
      for (const item of values.recipeItems) {
        const food =
          allFoodItems.data?.find((f) => f.id === item.foodItemId) ??
          destination.draft?.foods.get(item.foodItemId)
        if (!food) continue
        foods.set(food.id, food)
        foods.set("missing-" + food.id, food)
      }
      destination.change(next, {
        values: {
          ...values,
          instructions: instructions ?? values.instructions,
        },
        foods,
        dirty: carried.current || form.state.isDirty,
        shareWith: shareWith.filter((id) => id !== next),
        previousHousehold: destination.owner,
      })
    } catch (cause) {
      setError(cause)
      setSwitching(false)
    }
  }
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (form.state.isDirty || carried.current) event.preventDefault()
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [form])
  return (
    <div className="mx-auto max-w-3xl px-4 pb-10">
      <h1 className="mb-6 text-3xl font-bold">
        {recipe ? t("Edit recipe") : t("Create a recipe")}
      </h1>
      <form
        className="space-y-5 [&_.input]:min-w-0 [&_[role=combobox]]:max-w-full"
        onSubmit={(e) => {
          e.preventDefault()
          if (!uploading && !switching) void form.handleSubmit()
        }}
      >
        <section className="border-base-300 bg-base-100 rounded-2xl border px-4 py-2 sm:px-6">
          <h2 className="mt-3 text-xl font-semibold">{t("Recipe details")}</h2>
          {destination && (
            <form.Subscribe selector={(state) => state.isSubmitting}>
              {(submitting) => (
                <fieldset
                  disabled={switching || uploading || submitting}
                  className="border-base-300 mt-3 flex min-w-0 flex-col gap-3 border-b pb-4 sm:flex-row sm:items-start sm:gap-6"
                >
                  <div className="flex min-h-8 min-w-0 items-center gap-2 sm:shrink-0">
                    <House
                      size={17}
                      className="text-primary shrink-0"
                      aria-hidden="true"
                    />
                    <label
                      htmlFor={
                        destination.active === destination.defaultId
                          ? undefined
                          : "recipe-owner"
                      }
                      className="shrink-0 text-sm font-medium"
                    >
                      {t("Saved in")}
                    </label>
                    {destination.active === destination.defaultId ? (
                      <strong className="truncate text-sm">
                        {
                          destination.groups.find(
                            (g) => g.id === destination.owner,
                          )?.name
                        }
                      </strong>
                    ) : (
                      <select
                        id="recipe-owner"
                        className="select select-sm min-w-0 flex-1 sm:w-48 sm:flex-none"
                        value={destination.owner}
                        onChange={(event) =>
                          void changeOwner(event.target.value)
                        }
                      >
                        {[destination.defaultId, destination.active].map(
                          (id) => (
                            <option key={id} value={id}>
                              {
                                destination.groups.find((g) => g.id === id)
                                  ?.name
                              }{" "}
                              ·{" "}
                              {id === destination.defaultId
                                ? t("Default")
                                : t("Current")}
                            </option>
                          ),
                        )}
                      </select>
                    )}
                  </div>
                  {destination.groups.length > 1 && (
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <span className="text-base-content/70 text-sm">
                        {t("Share with")}
                      </span>
                      {destination.groups
                        .filter((g) => g.id !== destination.owner)
                        .map((group) => (
                          <label
                            key={group.id}
                            className="border-base-300 has-checked:bg-primary/10 has-checked:border-primary/40 flex min-h-8 max-w-full cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1 text-sm"
                          >
                            <input
                              type="checkbox"
                              className="checkbox checkbox-xs checkbox-primary shrink-0"
                              checked={shareWith.includes(group.id)}
                              onChange={(event) =>
                                setShareWith(
                                  event.target.checked
                                    ? [...shareWith, group.id]
                                    : shareWith.filter((id) => id !== group.id),
                                )
                              }
                            />
                            <span className="truncate">{group.name}</span>
                          </label>
                        ))}
                      {shareWith.length > 0 && (
                        <p className="text-base-content/70 basis-full text-xs">
                          {t(
                            "Planned meals keep a copy even if you stop sharing.",
                          )}
                        </p>
                      )}
                    </div>
                  )}
                </fieldset>
              )}
            </form.Subscribe>
          )}
          <form.AppField name="name">
            {(field) => <field.TextField label={t("Recipe name")} />}
          </form.AppField>
          <form.AppField name="description">
            {(field) => <field.TextField label={t("Short description")} />}
          </form.AppField>
          <form.Field name="tags">
            {(field) => (
              <RecipeTagInput
                value={field.state.value ?? ""}
                onChange={field.handleChange}
                onBlur={field.handleBlur}
                errors={field.state.meta.errors}
              />
            )}
          </form.Field>
          <form.Field name="image">
            {(field) => (
              <fieldset className="my-3" disabled={uploading}>
                <legend className="mb-1 font-medium">{t("Cover image")}</legend>
                <div className="flex flex-wrap items-center gap-2">
                  {field.state.value?.startsWith("https://") && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      alt=""
                      referrerPolicy="no-referrer"
                      className="size-14 rounded-lg object-cover"
                      src={field.state.value}
                    />
                  )}
                  <input
                    hidden
                    ref={coverInput}
                    type="file"
                    accept={recipeImageTypes.join(",")}
                    aria-label={t("Cover image")}
                    onChange={async (event) => {
                      const file = event.target.files?.[0]
                      event.target.value = ""
                      if (!file) return
                      setCoverError(undefined)
                      setUploading(true)
                      try {
                        field.handleChange(
                          await uploadRecipeImage(file, t, owner),
                        )
                      } catch (cause) {
                        setCoverError(
                          cause instanceof Error
                            ? cause.message
                            : t(
                                "Could not upload the photo. Please try again.",
                              ),
                        )
                      } finally {
                        setUploading(false)
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => coverInput.current?.click()}
                  >
                    <ImagePlus size={16} aria-hidden="true" />
                    {uploading
                      ? t("Uploading…")
                      : field.state.value
                        ? t("Replace photo")
                        : t("Upload photo")}
                  </button>
                  {field.state.value && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-square text-error"
                      aria-label={t("Remove cover image")}
                      onClick={() => {
                        setCoverError(undefined)
                        field.handleChange("")
                      }}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  )}
                </div>
                <p className="text-base-content/75 mt-1 text-xs">
                  {t(
                    "JPEG, PNG or WebP up to 5 MB. Uploaded photos are public.",
                  )}
                </p>
                {coverError && (
                  <p role="alert" className="text-error text-sm">
                    {coverError}
                  </p>
                )}
              </fieldset>
            )}
          </form.Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 sm:gap-4">
            <form.AppField name="servings">
              {(field) => (
                <field.NumberField label={t("Servings")} min={1} max={100} />
              )}
            </form.AppField>
            <form.AppField name="totalTimeMin">
              {(field) => (
                <field.NumberField
                  label={t("Total time (minutes)")}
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
              <h2 className="text-xl font-semibold">{t("Ingredients")}</h2>
              <p className="text-base-content/75 mb-3 text-sm">
                {t("Enter quantities for the number of servings above.")}
              </p>
              <ul className="space-y-2">
                {field.state.value.map((item, index) => (
                  <li
                    key={item.id ?? index}
                    className="bg-base-200 grid grid-cols-[minmax(0,1fr)_5.5rem] items-start gap-2 rounded-xl p-2 text-sm sm:grid-cols-[minmax(0,1.3fr)_6rem_minmax(0,1fr)_auto] [&>div]:my-0 [&>div]:min-w-0"
                  >
                    <form.AppField name={`recipeItems[${index}].foodItemId`}>
                      {(f) => (
                        <f.SelectorFieldAutocomplete
                          label={t("Ingredient")}
                          defaultSelectionText={
                            f.state.value?.startsWith("missing-")
                              ? t("Reselect {name}", {
                                  name:
                                    destination?.draft?.foods.get(f.state.value)
                                      ?.name ?? t("Ingredient"),
                                })
                              : t("Choose an ingredient")
                          }
                          options={options}
                        />
                      )}
                    </form.AppField>
                    <form.AppField name={`recipeItems[${index}].quantity`}>
                      {(f) => (
                        <f.NumberField
                          label={t("Quantity")}
                          min={0}
                          step={0.01}
                        />
                      )}
                    </form.AppField>
                    <form.AppField name={`recipeItems[${index}].details`}>
                      {(f) => (
                        <f.TextField
                          label={t("Preparation note")}
                          placeholder={t("Optional, e.g. finely chopped")}
                        />
                      )}
                    </form.AppField>
                    <button
                      type="button"
                      className="btn btn-ghost btn-square text-error mt-6 justify-self-end"
                      title={t("Remove ingredient")}
                      aria-label={t("Remove ingredient {number}", {
                        number: index + 1,
                      })}
                      onClick={() => field.removeValue(index)}
                    >
                      <Trash2 size={16} aria-hidden="true" />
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
                  {t("Add ingredient")}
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
                  {t("Create a new ingredient")}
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
                label={t("Cooking instructions")}
              />
            )}
          </form.AppField>
        </section>
        <FormError error={error} />
        <div className="flex gap-3">
          <fieldset disabled={uploading}>
            <form.AppForm>
              <form.SubscribeButton label={t("Save recipe")} />
            </form.AppForm>
          </fieldset>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              if (
                (!form.state.isDirty && !carried.current) ||
                window.confirm(t("Discard your unsaved recipe changes?"))
              )
                window.location.assign(
                  (destination || owner
                    ? "/h/" + (destination?.active ?? owner)
                    : "") + (recipe ? `/recipes/${recipe.id}` : "/recipes"),
                )
            }}
          >
            {t("Cancel")}
          </button>
        </div>
      </form>
      <dialog
        ref={dialog}
        aria-label={t("Create an ingredient")}
        className="modal"
      >
        <div className="modal-box">
          <button
            type="button"
            className="btn btn-ghost btn-circle float-right"
            aria-label={t("Close dialog")}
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
          <button>{t("Close ingredient dialog")}</button>
        </form>
      </dialog>
    </div>
  )
}
