"use client"
import { useI18n } from "~/i18n/client"
import { useCategoryOptions } from "./useCategoryOptions"
import { errorMessage } from "./requestState"
import { formOptions } from "@tanstack/react-form"
import { useEffect, useState } from "react"
import { useAppForm } from "~/server/forms/forms"
import { api, type RouterInputs, type RouterOutputs } from "~/trpc/react"
import type { zIdType } from "~/types/generalZod"
import { zFoodItem, type zFoodItemType } from "~/types/validators"

type FoodItem = RouterOutputs["foodItems"]["getFoodItem"]
type CreateFoodItemRequest = RouterInputs["foodItems"]["createFoodItem"]

export default function IngredientForm(props: {
  id?: zIdType
  initialData?: FoodItem
  finishAction?: (saved: { id: string }) => void
  deleteAction?: (id: zIdType) => void | Promise<void>
}) {
  const { t } = useI18n()

  const hasNoId = !props.id
  const apiUtils = api.useUtils()
  const [error, setError] = useState<string>()
  const [deleting, setDeleting] = useState(false)
  const createFoodItem = api.foodItems.createFoodItem.useMutation()
  const { allCategories, createNewCategory } = useCategoryOptions()

  const initialData: zFoodItemType = {
    name: props.initialData?.name ?? "",
    details: props.initialData?.details ?? "",
    description: props.initialData?.description ?? "",
    unit: props.initialData?.unit ?? "",
    multiples: props.initialData?.multiples ?? 1,
    shoppingIgnore: props.initialData?.shoppingIgnore ?? false,
    categoryId: props.initialData?.categoryId ?? null,
  }

  const formOpts = formOptions({
    defaultValues: initialData,
    validators: {
      onChange: zFoodItem,
    },
    onSubmit: async ({ value }: { value: CreateFoodItemRequest }) => {
      setError(undefined)
      try {
        const saved = await createFoodItem.mutateAsync({
          ...value,
          id: props.id,
        })
        await Promise.all([
          apiUtils.foodItems.invalidate(),
          apiUtils.recipes.invalidate(),
          apiUtils.list.invalidate(),
        ])
        props.finishAction?.(saved)
      } catch (cause) {
        setError(
          cause instanceof Error
            ? errorMessage(cause, t)
            : t("Could not save this ingredient. Please try again."),
        )
      }
    },
  })
  const form = useAppForm({
    ...formOpts,
  })

  useEffect(() => {
    form.reset()
  }, [form, props.id])

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        e.stopPropagation()
        await form.handleSubmit()
      }}
    >
      <h2 className="mb-4 text-xl font-semibold">
        {props.id ? t("Edit ingredient") : t("Add ingredient")}
      </h2>
      {error && (
        <p role="alert" className="alert alert-error mb-3">
          {error}
        </p>
      )}
      <fieldset
        className="min-w-0"
        disabled={createFoodItem.isPending || deleting}
      >
        <form.AppField name="name">
          {(field) => <field.TextField label={t("Ingredient name")} />}
        </form.AppField>
        <form.AppField name="details">
          {(field) => (
            <field.TextField
              label={t("Details")}
              placeholder={t("e.g. raw, canned or frozen")}
            />
          )}
        </form.AppField>
        <form.AppField name="description">
          {(field) => <field.TextField label={t("Description")} />}
        </form.AppField>
        <div className="grid grid-cols-2 gap-3">
          <form.AppField name="multiples">
            {(field) => (
              <field.NumberField
                label={t("Pack size")}
                min={0.01}
                step={0.01}
              />
            )}
          </form.AppField>
          <form.AppField name="unit">
            {(field) => (
              <field.TextField
                label={t("Unit")}
                placeholder={t("e.g. g, cans")}
              />
            )}
          </form.AppField>
        </div>
        <p className="text-base-content/70 text-sm">
          {t(
            "Shopping quantities round up to a full pack. For a 500 g bag, enter 500 and g.",
          )}
        </p>
        <form.AppField name="categoryId">
          {(field) => (
            <field.SelectorFieldAutocomplete
              label={t("Category")}
              defaultSelectionText={t("Uncategorized")}
              options={allCategories}
              createNewItem={createNewCategory}
            />
          )}
        </form.AppField>
        <form.AppField name="shoppingIgnore">
          {(field) => (
            <field.SwitchField
              label={t("Exclude from shopping list")}
              className="mt-3"
            />
          )}
        </form.AppField>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <form.AppForm>
            <form.SubscribeButton label={t("Save ingredient")} />
          </form.AppForm>
          {!hasNoId && props.deleteAction && (
            <form.AppForm>
              <button
                type="button"
                className="btn btn-ghost text-error"
                onClick={async () => {
                  if (
                    !window.confirm(
                      t("Delete “{name}”? This can’t be undone.", {
                        name: props.initialData?.name ?? t("this ingredient"),
                      }),
                    )
                  )
                    return
                  setDeleting(true)
                  setError(undefined)
                  try {
                    await props.deleteAction!(props.id!)
                  } catch (cause) {
                    setError(
                      cause instanceof Error
                        ? errorMessage(cause, t)
                        : t("Could not delete this ingredient."),
                    )
                  } finally {
                    setDeleting(false)
                  }
                }}
              >
                {t("Delete ingredient")}
              </button>
            </form.AppForm>
          )}
        </div>
      </fieldset>
    </form>
  )
}
