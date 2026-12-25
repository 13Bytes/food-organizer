"use client"
import { useI18n } from "~/i18n/client"

import {
  Archive,
  ArchiveRestore,
  CalendarPlus,
  Copy,
  Minus,
  Plus,
  X,
} from "lucide-react"
import Link from "~/app/_components/householdLink"
import { useRouter } from "next/navigation"
import { useRef, useState } from "react"
import { api, type RouterOutputs } from "~/trpc/react"
import MealForm from "./mealForm"
import { FormError } from "./requestState"

export default function RecipeTools({
  recipe,
}: {
  recipe: RouterOutputs["recipes"]["getRecipe"]
}) {
  const { locale, t } = useI18n()

  const quantityFormat = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 3,
  })

  const [amount, setAmount] = useState(String(recipe.servings))
  const valid =
    Number.isInteger(Number(amount)) &&
    Number(amount) >= 1 &&
    Number(amount) <= 100
  const servings = valid ? Number(amount) : recipe.servings
  const [error, setError] = useState<unknown>(null)
  const plan = useRef<HTMLDialogElement>(null)
  const [meal, setMeal] = useState<{
    datetime: Date
    servings: number
    recipeId: string
  }>()
  const [scheduled, setScheduled] = useState(false)
  const archive = api.recipes.archiveRecipe.useMutation()
  const restore = api.recipes.restoreRecipe.useMutation()
  const duplicate = api.recipes.duplicateRecipe.useMutation()
  const utils = api.useUtils()
  const router = useRouter()
  const pending = archive.isPending || restore.isPending || duplicate.isPending

  async function changeRecipe(copy: boolean) {
    setError(null)
    try {
      const mutation = copy ? duplicate : recipe.archivedAt ? restore : archive
      const result = await mutation.mutateAsync({ id: recipe.id })
      await utils.recipes.invalidate()
      if (copy)
        window.location.assign(
          "/h/" + result.groupId + "/recipes/" + result.id + "/edit",
        )
      else router.refresh()
    } catch (cause) {
      setError(cause)
    }
  }
  return (
    <section className="space-y-4">
      {recipe.archivedAt && (
        <p className="alert">
          {t(
            "This recipe is archived. Restore it to plan new meals. Existing plans are unchanged.",
          )}
        </p>
      )}
      {!recipe.isSnapshot && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-primary grow sm:grow-0"
            disabled={pending || !!recipe.archivedAt || !valid}
            onClick={() => {
              setScheduled(false)
              setMeal({
                recipeId: recipe.id,
                servings: Math.min(servings, 20),
                datetime: new Date(),
              })
              plan.current?.showModal()
            }}
          >
            <CalendarPlus size={18} aria-hidden="true" />
            {t("Plan this recipe")}
          </button>
          {!recipe.readOnly && (
            <>
              {" "}
              <button
                type="button"
                className="btn btn-outline grow sm:grow-0"
                disabled={pending}
                onClick={() => void changeRecipe(true)}
              >
                <Copy size={16} aria-hidden="true" />
                {t("Duplicate recipe")}
              </button>
              <button
                type="button"
                className="btn btn-ghost grow sm:grow-0"
                disabled={pending}
                onClick={() => void changeRecipe(false)}
              >
                {recipe.archivedAt ? (
                  <>
                    <ArchiveRestore size={16} aria-hidden="true" />
                    {t("Restore recipe")}
                  </>
                ) : (
                  <>
                    <Archive size={16} aria-hidden="true" />
                    {t("Archive recipe")}
                  </>
                )}
              </button>
            </>
          )}{" "}
        </div>
      )}
      {scheduled && (
        <p className="text-primary" role="status">
          {t("Meal saved.")}{" "}
          <Link className="link" href="/calendar">
            {t("View calendar")}
          </Link>
        </p>
      )}
      <FormError error={error} />
      <div className="bg-base-100 border-base-300 rounded-2xl border p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">{t("Ingredients")}</h2>
          <div className="flex items-center gap-2">
            <label htmlFor="recipe-servings" className="text-sm font-medium">
              {t("Servings")}
            </label>
            <div className="join">
              <button
                type="button"
                aria-label={t("Decrease servings")}
                disabled={servings <= 1}
                className="btn join-item btn-square"
                onClick={() => setAmount(String(servings - 1))}
              >
                <Minus size={16} aria-hidden="true" />
              </button>
              <input
                id="recipe-servings"
                type="number"
                inputMode="numeric"
                className="input join-item w-16 [appearance:textfield] px-1 text-center tabular-nums [&::-webkit-inner-spin-button]:appearance-none"
                value={amount}
                aria-invalid={!valid}
                min={1}
                max={100}
                step={1}
                onChange={(event) => setAmount(event.target.value)}
              />
              <button
                type="button"
                aria-label={t("Increase servings")}
                disabled={servings >= 100}
                className="btn join-item btn-square"
                onClick={() => setAmount(String(servings + 1))}
              >
                <Plus size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
        {!valid ? (
          <p role="alert" className="text-error mt-2 text-sm">
            {t("Enter a whole number from 1 to 100.")}
          </p>
        ) : (
          servings !== recipe.servings && (
            <p role="status" className="text-base-content/75 mt-2 text-sm">
              {t("Only ingredient amounts are scaled.")}{" "}
              <button
                className="link"
                type="button"
                onClick={() => setAmount(String(recipe.servings))}
              >
                {t("Reset to")} {recipe.servings}
              </button>
            </p>
          )
        )}
        {servings > 20 && (
          <p className="text-base-content/75 mt-2 text-sm">
            {t("Each planned meal can have up to 20 servings.")}
          </p>
        )}
        {!recipe.recipeItems.length && (
          <p className="text-base-content/75 mt-4">
            {t(
              "Edit the recipe to add ingredients to your shopping list when planned.",
            )}
          </p>
        )}
        <ul className="divide-base-300 mt-3 divide-y">
          {recipe.recipeItems.map((item) => {
            const quantity = item.quantityPerServing * servings
            return (
              <li key={item.id}>
                <label className="flex cursor-pointer items-start gap-3 py-3 wrap-anywhere">
                  <input
                    type="checkbox"
                    className="peer checkbox checkbox-sm checkbox-primary mt-0.5"
                    aria-label={t("Prepared {name}", {
                      name: item.foodItem.name,
                    })}
                  />
                  <span className="peer-checked:text-base-content/60 min-w-0 flex-1 peer-checked:line-through">
                    {item.foodItem.name}
                    {item.details && (
                      <span className="text-base-content/75 ml-1">
                        ({item.details})
                      </span>
                    )}
                  </span>
                  <span className="peer-checked:text-base-content/60 max-w-1/2 text-right font-semibold tabular-nums">
                    {quantity > 0 && quantity < 0.001
                      ? `<${quantityFormat.format(0.001)}`
                      : quantityFormat.format(quantity)}{" "}
                    {item.foodItem.unit}
                  </span>
                </label>
              </li>
            )
          })}
        </ul>
      </div>
      <dialog
        ref={plan}
        className="modal"
        aria-label={t("Plan {name}", { name: recipe.name })}
        onClose={() => setMeal(undefined)}
      >
        <div className="modal-box">
          <button
            type="button"
            aria-label={t("Close meal dialog")}
            className="btn btn-ghost btn-circle float-right"
            onClick={() => plan.current?.close()}
          >
            <X size={18} aria-hidden="true" />
          </button>
          {meal && (
            <MealForm
              initialData={meal}
              finishAction={() => {
                setScheduled(true)
                plan.current?.close()
              }}
            />
          )}
        </div>
        <form method="dialog" className="modal-backdrop">
          <button>{t("Close")}</button>
        </form>
      </dialog>
    </section>
  )
}
