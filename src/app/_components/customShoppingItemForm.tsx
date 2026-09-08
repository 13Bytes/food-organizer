"use client"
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
  const hasNoId = !props.id
  const apiUtils = api.useUtils()
  const [error, setError] = useState<string>()
  const [deleting, setDeleting] = useState(false)

  const upsertCustomListItem = api.list.upsertCustomListItem.useMutation()
  const getAllCategories = api.categories.getAll.useQuery()
  const newCategoryRequest = api.categories.addCategroy.useMutation()
  // Fetch all existing food items for suggestion (scoped to group via backend)
  const foodItemsQuery = api.foodItems.getAllFoodItems.useQuery()

  const initialData: zUpsertCustomListItemType = {
    name: props.initialData?.name ?? "",
    details: props.initialData?.details ?? "",
    quantity: props.initialData?.quantity ?? 1,
    unit: props.initialData?.unit ?? "",
    categoryId: props.initialData?.categoryId ?? null,
  }

  const allCategories = (getAllCategories.data ?? []).map((category) => ({
    id: category.id,
    label: category.name,
  }))

  const createNewCategory = async (name: string) => {
    const newCategory = await newCategoryRequest.mutateAsync({ name })
    void apiUtils.categories.invalidate()
    apiUtils.categories.getAll.setData(undefined, (old) => {
      if (!old) return []
      return [...old, { ...newCategory }]
    })
    return { id: newCategory.id, label: newCategory.name }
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
            ? cause.message
            : "Could not save this item. Please try again.",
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
      <fieldset disabled={upsertCustomListItem.isPending || deleting}>
        <form.AppField name="name">
          {(field) => (
            <div className="flex flex-col gap-2">
              <field.TextField label="Name" />
              {suggestions.length > 0 && (
                <div className="flex flex-col gap-1">
                  <div className="text-xs opacity-60">Similar items:</div>
                  <div className="flex flex-wrap gap-2">
                    {suggestions.map((s) => (
                      <button
                        type="button"
                        key={s.id}
                        className="btn btn-xs btn-outline"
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
            <field.TextField label="Details" placeholder="Optional" />
          )}
        </form.AppField>
        <form.AppField name="quantity">
          {(field) => (
            <field.NumberField label="Quantity" min={0.1} step={0.1} />
          )}
        </form.AppField>
        <form.AppField name="unit">
          {(field) => (
            <field.TextField
              label="Unit"
              placeholder="Optional: e.g: Can, Bag, pcs, L, g, ..."
            />
          )}
        </form.AppField>
        <form.AppField name="categoryId">
          {(field) => (
            <field.SelectorFieldAutocomplete
              label="Category"
              options={allCategories}
              createNewItem={createNewCategory}
            />
          )}
        </form.AppField>

        <form.AppForm>
          <form.SubscribeButton label="Save item" />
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
                      : "Could not delete this item.",
                  )
                } finally {
                  setDeleting(false)
                }
              }}
            >
              Delete item
            </button>
          </form.AppForm>
        )}
      </fieldset>
    </form>
  )
}
