"use client"
import { useI18n } from "~/i18n/client"
import { formOptions } from "@tanstack/react-form"
import Link from "~/app/_components/householdLink"
import { useEffect, useMemo, useRef, useState } from "react"
import { FormError } from "./requestState"
import { useAppForm } from "~/server/forms/forms"
import { api, type RouterInputs, type RouterOutputs } from "~/trpc/react"
import type { zIdType } from "~/types/generalZod"
import { zUpsertMeal } from "~/types/validators"

type Meal = RouterOutputs["meals"]["getNextMeals"][number]
type CreateMealRequest = RouterInputs["meals"]["upsertMeal"]

export default function MealForm(props: {
  id?: zIdType
  initialData?: Partial<Meal>
  finishAction?: (datetime: Date) => void
  deleteAction?: (id: zIdType) => void | Promise<void>
  timeZone?: string
}) {
  const { t } = useI18n()

  const { id, deleteAction } = props
  const apiUtils = api.useUtils()

  const allRecipes = api.recipes.getAllRecipes.useQuery()
  const createMeal = api.meals.upsertMeal.useMutation()
  const household = api.groups.getMyGroup.useQuery(undefined, {
    enabled: !props.timeZone || !!allRecipes.data?.some((r) => r.shared),
  })
  const timeZone = props.timeZone ?? household.data?.timeZone
  const [error, setError] = useState<unknown>()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [review, setReview] = useState<
    RouterOutputs["meals"]["review"] & { recipeId: string }
  >()
  const [choices, setChoices] = useState<Record<string, string>>({})
  const requestId = useRef<string | null>(null)
  const active = useRef(false)
  const noRecipes = allRecipes.data?.length === 0 && !props.initialData?.recipe

  const initialData = useMemo(
    () => ({
      servings: props.initialData?.servings ?? 2,
      datetime: props.initialData?.datetime ?? new Date(),
      recipeId: props.initialData?.recipeId ?? "",
    }),
    [
      props.initialData?.servings,
      props.initialData?.datetime,
      props.initialData?.recipeId,
    ],
  )

  const formOpts = formOptions({
    defaultValues: initialData,
    validators: {
      onChange: zUpsertMeal,
    },
    onSubmit: async ({ value }: { value: CreateMealRequest }) => {
      setError(undefined)
      try {
        const shared = allRecipes.data?.some(
          (r) => r.id === value.recipeId && r.shared,
        )
        let version: string | undefined
        if (shared) {
          const current = await apiUtils.meals.review.fetch(
            { recipeId: value.recipeId },
            { staleTime: 0 },
          )
          if (!active.current) return
          const missing = current.rows.filter((row) => row.matches.length !== 1)
          if (
            missing.length &&
            (review?.recipeId !== value.recipeId ||
              review.version !== current.version ||
              missing.some((row) => !choices[row.id]))
          ) {
            setReview({ ...current, recipeId: value.recipeId })
            if (review?.version !== current.version)
              setChoices(
                Object.fromEntries(
                  missing.flatMap((row) => {
                    const previous = review?.rows.find(
                      (old) => old.id === row.id,
                    )
                    const choice = choices[row.id]
                    return choice &&
                      JSON.stringify(previous) === JSON.stringify(row)
                      ? [[row.id, choice]]
                      : []
                  }),
                ),
              )
            return
          }
          version = current.version
        }
        requestId.current ??= crypto.randomUUID()
        await createMeal.mutateAsync({
          ...value,
          id: props.id,
          requestId: requestId.current,
          version,
          choices: shared ? choices : undefined,
        })
        requestId.current = null
        await Promise.all([
          apiUtils.meals.invalidate(),
          apiUtils.foodItems.invalidate(),
          apiUtils.list.invalidate(),
          apiUtils.recipes.invalidate(),
        ])
        if (active.current) props.finishAction?.(value.datetime)
      } catch (cause) {
        setError(cause)
      }
    },
  })
  const form = useAppForm({
    ...formOpts,
  })

  useEffect(() => {
    active.current = true
    form.reset(initialData)
    requestId.current = null
    setReview(undefined)
    setChoices({})
    setError(undefined)
    setConfirmDelete(false)
    return () => {
      active.current = false
    }
  }, [form, props.id, initialData])

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        e.stopPropagation()
        if (!confirmDelete && !deleting && timeZone && !noRecipes)
          await form.handleSubmit()
      }}
    >
      <h2 className="mb-4 text-xl font-semibold">
        {props.id ? t("Edit meal") : t("Plan a meal")}
      </h2>
      <FormError error={error} />
      {allRecipes.error && (
        <p role="alert">
          {t("Recipes could not load.")}{" "}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => void allRecipes.refetch()}
          >
            {t("Retry")}
          </button>
        </p>
      )}
      {!props.timeZone && household.error && (
        <p role="alert">
          {t("Household settings could not load.")}{" "}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => void household.refetch()}
          >
            {t("Retry settings")}
          </button>
        </p>
      )}
      {noRecipes && (
        <p className="mb-3">
          <Link className="link link-primary" href="/recipes/new">
            {t("Create a recipe")}
          </Link>{" "}
          {t("before planning your first meal.")}
        </p>
      )}
      {!noRecipes && (
        <fieldset
          className="min-w-0"
          disabled={createMeal.isPending || deleting || !timeZone}
        >
          <fieldset className="min-w-0" disabled={confirmDelete}>
            <form.AppField name="datetime">
              {(field) => (
                <field.DateTimeField
                  label={t("Date and time")}
                  timeZone={timeZone ?? "Europe/Berlin"}
                />
              )}
            </form.AppField>

            <form.AppField name="recipeId">
              {(field) => (
                <field.SelectorFieldAutocomplete
                  options={[
                    ...(allRecipes.data ?? []),
                    ...(props.initialData?.recipe &&
                    !allRecipes.data?.some(
                      (r) => r.id === props.initialData?.recipeId,
                    )
                      ? [props.initialData.recipe]
                      : []),
                  ].map((item) => ({
                    id: item.id,
                    label:
                      item.name +
                      ("shared" in item && item.shared
                        ? " · " + t("Shared with you")
                        : ""),
                  }))}
                  label={t("Recipe")}
                  defaultSelectionText={
                    allRecipes.isLoading
                      ? t("Loading recipes…")
                      : t("Choose a recipe")
                  }
                  showOptions="auto"
                />
              )}
            </form.AppField>

            <form.AppField name="servings">
              {(field) => (
                <field.SliderField
                  label={t("Servings")}
                  min={1}
                  step={1}
                  max={20}
                />
              )}
            </form.AppField>
          </fieldset>
          {review && !confirmDelete && (
            <form.Subscribe selector={(state) => state.values}>
              {(values) =>
                values.recipeId === review.recipeId ? (
                  <section className="bg-base-200 mb-4 rounded-xl p-3">
                    <h3 className="font-semibold">
                      {t("Review ingredients")}{" "}
                      {household.data?.name && " · " + household.data.name}
                    </h3>
                    <p className="text-sm">
                      {
                        allRecipes.data?.find((r) => r.id === review.recipeId)
                          ?.name
                      }{" "}
                      · {values.servings} {t("servings")}
                    </p>
                    <p role="status" className="text-sm">
                      {t("{matched} matched · {missing} need a choice", {
                        matched: review.rows.filter(
                          (r) => r.matches.length === 1,
                        ).length,
                        missing: review.rows.filter(
                          (r) => r.matches.length !== 1,
                        ).length,
                      })}
                    </p>
                    {review.rows.some((row) => row.matches.length === 1) && (
                      <details className="mt-2 text-sm">
                        <summary className="cursor-pointer">
                          {t("Matched ingredients")}
                        </summary>
                        {review.rows
                          .filter((r) => r.matches.length === 1)
                          .map((r) => (
                            <p key={r.id}>
                              {r.name} ·{" "}
                              {Number(
                                (
                                  r.quantityPerServing * values.servings
                                ).toFixed(3),
                              )}{" "}
                              {r.unit}
                            </p>
                          ))}
                      </details>
                    )}
                    {review.rows
                      .filter((row) => row.matches.length !== 1)
                      .map((row) => (
                        <fieldset
                          key={row.id}
                          className="border-base-300 mt-3 border-t pt-2"
                        >
                          <legend className="font-medium">
                            {row.name} {row.details && "(" + row.details + ")"}{" "}
                            ·{" "}
                            {Number(
                              (
                                row.quantityPerServing * values.servings
                              ).toFixed(3),
                            )}{" "}
                            {row.unit}
                          </legend>
                          {[
                            ...row.matches.map((m, i) => ({
                              id: m.id,
                              label:
                                m.name +
                                " " +
                                (m.details ?? "") +
                                " #" +
                                (i + 1),
                            })),
                            {
                              id: "create",
                              label: t("Add to household ingredients"),
                            },
                            { id: "manual", label: t("Shopping list only") },
                          ].map((option) => (
                            <label
                              key={option.id}
                              className="flex items-center gap-2 py-1 text-sm"
                            >
                              <input
                                type="radio"
                                className="radio radio-sm radio-primary"
                                required
                                name={"ingredient-" + row.id}
                                checked={choices[row.id] === option.id}
                                onChange={() =>
                                  setChoices((old) => ({
                                    ...old,
                                    [row.id]: option.id,
                                  }))
                                }
                              />
                              {option.label}
                            </label>
                          ))}
                        </fieldset>
                      ))}
                  </section>
                ) : null
              }
            </form.Subscribe>
          )}
          {confirmDelete && id && deleteAction ? (
            <div className="border-base-300 border-t pt-4">
              <p role="status" className="mb-3">
                {t(
                  "Remove this meal and its ingredients from the shopping list?",
                )}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    setConfirmDelete(false)
                    setError(undefined)
                  }}
                >
                  {t("Cancel")}
                </button>
                <button
                  type="button"
                  className="btn btn-error"
                  onClick={async () => {
                    setDeleting(true)
                    setError(undefined)
                    try {
                      await deleteAction(id)
                      if (active.current)
                        props.finishAction?.(initialData.datetime)
                    } catch (cause) {
                      setError(cause)
                    } finally {
                      setDeleting(false)
                    }
                  }}
                >
                  {deleting ? t("Deleting…") : t("Confirm deletion")}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <form.AppForm>
                <form.SubscribeButton label={t("Save meal")} />
              </form.AppForm>
              {id && deleteAction && (
                <button
                  type="button"
                  className="btn btn-ghost text-error"
                  onClick={() => {
                    setError(undefined)
                    setConfirmDelete(true)
                  }}
                >
                  {t("Delete meal")}
                </button>
              )}
            </div>
          )}
        </fieldset>
      )}
    </form>
  )
}
