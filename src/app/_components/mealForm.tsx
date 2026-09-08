"use client"
import { formOptions } from "@tanstack/react-form"
import { useEffect, useMemo, useState } from "react"
import { useAppForm } from "~/server/forms/forms"
import { api, type RouterInputs, type RouterOutputs } from "~/trpc/react"
import type { zIdType } from "~/types/generalZod"
import { zUpsertMeal } from "~/types/validators"

type Meal = RouterOutputs["meals"]["getNextMeals"][number]
type CreateMealRequest = RouterInputs["meals"]["upsertMeal"]

export default function MealForm(props: {
  id?: zIdType
  initialData?: Partial<Meal>
  finishAction?: () => void
  deleteAction?: (id: zIdType) => void | Promise<void>
  timeZone?: string
}) {
  const hasNoId = !props.id
  const apiUtils = api.useUtils()

  const allRecipes = api.recipes.getAllRecipes.useQuery()
  const createMeal = api.meals.upsertMeal.useMutation()
  const household = api.groups.getMyGroup.useQuery(undefined, {
    enabled: !props.timeZone,
  })
  const timeZone = props.timeZone ?? household.data?.timeZone
  const [error, setError] = useState<string>()
  const [deleting, setDeleting] = useState(false)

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
        props.finishAction?.()
      } catch (cause) {
        setError(
          cause instanceof Error
            ? cause.message
            : "Could not save this meal. Please try again.",
        )
      }
    },
  })
  const form = useAppForm({
    ...formOpts,
  })

  useEffect(() => {
    form.reset(initialData)
    setError(undefined)
  }, [form, props.id, initialData])

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        e.stopPropagation()
        await form.handleSubmit()
      }}
    >
      <h2 className="mb-4 text-xl font-semibold">
        {props.id ? "Edit meal" : "Plan a meal"}
      </h2>
      {error && (
        <p role="alert" className="alert alert-error mb-3">
          {error}
        </p>
      )}
      {allRecipes.error && (
        <p role="alert">
          Recipes could not load.{" "}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => void allRecipes.refetch()}
          >
            Retry
          </button>
        </p>
      )}
      {!props.timeZone && household.error && (
        <p role="alert">
          Household settings could not load.{" "}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => void household.refetch()}
          >
            Retry settings
          </button>
        </p>
      )}
      {allRecipes.data?.length === 0 && !props.initialData?.recipe && (
        <p className="mb-3">Create a recipe before planning your first meal.</p>
      )}
      <fieldset disabled={createMeal.isPending || deleting || !timeZone}>
        <form.AppField name="datetime">
          {(field) => (
            <field.DateTimeField
              label="Date and time"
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
              label="Recipe"
              defaultSelectionText="Select Recipe"
              showOptions="auto"
            />
          )}
        </form.AppField>

        <form.AppField name="servings">
          {(field) => (
            <field.SliderField label="Servings" min={1} step={1} max={20} />
          )}
        </form.AppField>

        <form.AppForm>
          <form.SubscribeButton label="Save meal" />
        </form.AppForm>
        {!hasNoId && props.deleteAction && (
          <form.AppForm>
            <button
              type="button"
              className="btn btn-error btn-outline mt-3"
              onClick={async () => {
                setDeleting(true)
                setError(undefined)
                try {
                  await props.deleteAction!(props.id!)
                } catch (cause) {
                  setError(
                    cause instanceof Error
                      ? cause.message
                      : "Could not delete this meal.",
                  )
                } finally {
                  setDeleting(false)
                }
              }}
            >
              Delete meal
            </button>
          </form.AppForm>
        )}
      </fieldset>
    </form>
  )
}
