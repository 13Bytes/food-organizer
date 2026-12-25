"use client"
import { useI18n } from "~/i18n/client"
import { formOptions } from "@tanstack/react-form"
import Link from "next/link"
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
    enabled: !props.timeZone,
  })
  const timeZone = props.timeZone ?? household.data?.timeZone
  const [error, setError] = useState<unknown>()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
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
        await createMeal.mutateAsync({ ...value, id: props.id })
        await Promise.all([
          apiUtils.meals.invalidate(),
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
                    label: `${item.name}`,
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
