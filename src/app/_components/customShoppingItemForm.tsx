"use client"
import { useI18n } from "~/i18n/client"
import { useCategoryOptions } from "./useCategoryOptions"
import { errorMessage } from "./requestState"
import { formOptions, useStore } from "@tanstack/react-form"
import { useEffect, useMemo, useCallback, useState } from "react"
import { useAppForm } from "~/server/forms/forms"
import { api, type RouterOutputs } from "~/trpc/react"
import type { zIdType } from "~/types/generalZod"
import {
  zUpsertCustomListItem,
  type zUpsertCustomListItemType,
} from "~/types/validators"

export default function CustomShoppingItemForm(props: {
  id?: zIdType
  initialData?: zUpsertCustomListItemType
  finishAction?: () => void
  deleteAction?: (id: zIdType) => void | Promise<void>
}) {
  const { t } = useI18n()

  const hasNoId = !props.id
  const apiUtils = api.useUtils()
  const [error, setError] = useState<string>()
  const [deleting, setDeleting] = useState(false)

  const upsertCustomListItem = api.list.upsertCustomListItem.useMutation()
  const { allCategories, createNewCategory } = useCategoryOptions()
  // Fetch all existing food items for suggestion (scoped to group via backend)
  const foodItemsQuery = api.foodItems.getAllFoodItems.useQuery()

  const initialData: zUpsertCustomListItemType = {
    name: props.initialData?.name ?? "",
    details: props.initialData?.details ?? "",
    quantity: props.initialData?.quantity ?? 1,
    unit: props.initialData?.unit ?? "",
    categoryId: props.initialData?.categoryId ?? null,
  }

  const formOpts = formOptions({
    defaultValues: initialData,
    validators: {
      onChange: zUpsertCustomListItem,
    },
    onSubmit: async ({ value }: { value: zUpsertCustomListItemType }) => {
      setError(undefined)
      try {
        await upsertCustomListItem.mutateAsync({ ...value, id: props.id })
        await apiUtils.list.invalidate()
        props.finishAction?.()
      } catch (cause) {
        setError(
          cause instanceof Error
            ? errorMessage(cause, t)
            : t("Could not save this item. Please try again."),
        )
      }
    },
  })
  const form = useAppForm({
    ...formOpts,
  })

  // Reset form when switching editing id
  useEffect(() => {
    form.reset()
  }, [form, props.id])

  type FoodItem = RouterOutputs["foodItems"]["getAllFoodItems"][number]

  const enteredTitle: string = useStore(form.store, (s) => {
    return s.values.name
  })

  const suggestions = useMemo(() => {
    const input = enteredTitle.trim().toLowerCase()
    if (input.length < 2) {
      return [] as FoodItem[]
    }
    const existing = foodItemsQuery.data ?? []

    const score = (candidate: string) => {
      const lc = candidate.toLowerCase()
      if (lc === input) return 0
      if (lc.startsWith(input)) return 1
      if (lc.includes(input)) return 2
      return 10 + Math.abs(lc.length - input.length)
    }

    return existing
      .map((it) => ({ item: it, s: score(it.name) }))
      .filter((candidate) => candidate.s < 10)
      .sort((a, b) => a.s - b.s)
      .slice(0, 5)
      .map((r) => r.item)
  }, [enteredTitle, foodItemsQuery.data])

  const applySuggestion = useCallback(
    (item: FoodItem) => {
      form.setFieldValue("name", item.name)
      form.setFieldValue("details", item.details ?? "")
      form.setFieldValue("unit", item.unit ?? "")
      form.setFieldValue("categoryId", item.categoryId ?? null)
    },
    [form],
  )

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        e.stopPropagation()
        await form.handleSubmit()
      }}
    >
      {error && (
        <p role="alert" className="alert alert-error mb-3">
          {error}
        </p>
      )}
      <fieldset
        className="min-w-0"
        disabled={upsertCustomListItem.isPending || deleting}
      >
        <form.AppField name="name">
          {(field) => (
            <div className="flex flex-col gap-2">
              <field.TextField label={t("Name")} />
              {suggestions.length > 0 && (
                <div className="flex flex-col gap-1">
                  <div className="text-xs opacity-60">
                    {t("Use an ingredient")}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {suggestions.map((s) => (
                      <button
                        type="button"
                        key={s.id}
                        className="btn btn-sm btn-soft btn-primary h-auto max-w-full py-2 [overflow-wrap:anywhere]"
                        onClick={() => applySuggestion(s)}
                      >
                        {s.name}
                        {s.unit ? (
                          <span className="ms-1 opacity-60">{s.unit}</span>
                        ) : null}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </form.AppField>
        <form.AppField name="details">
          {(field) => (
            <field.TextField label={t("Details")} placeholder={t("Optional")} />
          )}
        </form.AppField>
        <div className="grid grid-cols-2 gap-3">
          <form.AppField name="quantity">
            {(field) => (
              <field.NumberField label={t("Quantity")} min={0.01} step={0.01} />
            )}
          </form.AppField>
          <form.AppField name="unit">
            {(field) => (
              <field.TextField
                label={t("Unit")}
                placeholder={t("e.g. cans, kg")}
              />
            )}
          </form.AppField>
        </div>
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

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <form.AppForm>
            <form.SubscribeButton label={t("Save item")} />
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
                        name: props.initialData?.name ?? t("this item"),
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
                        : t("Could not delete this item."),
                    )
                  } finally {
                    setDeleting(false)
                  }
                }}
              >
                {t("Delete item")}
              </button>
            </form.AppForm>
          )}
        </div>
      </fieldset>
    </form>
  )
}
