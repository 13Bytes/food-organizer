"use client"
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
  finishAction?: () => void
  deleteAction?: (id: zIdType) => void | Promise<void>
}) {
  const hasNoId = !props.id
  const apiUtils = api.useUtils()
  const [error, setError] = useState<string>()
  const [deleting, setDeleting] = useState(false)
  const createFoodItem = api.foodItems.createFoodItem.useMutation()
  const getAllCategories = api.categories.getAll.useQuery()
  const newCategoryRequest = api.categories.addCategroy.useMutation()

  const allCategories = (getAllCategories.data ?? []).map((category) => ({
    id: category.id,
    label: category.name,
  }))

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
        await createFoodItem.mutateAsync({ ...value, id: props.id })
        await Promise.all([
          apiUtils.foodItems.invalidate(),
          apiUtils.list.invalidate(),
        ])
        props.finishAction?.()
      } catch (cause) {
        setError(
          cause instanceof Error
            ? cause.message
            : "Could not save this ingredient. Please try again.",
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

  const createNewCategory = async (name: string) => {
    const newCategory = await newCategoryRequest.mutateAsync({ name })
    void apiUtils.categories.invalidate()
    apiUtils.categories.getAll.setData(undefined, (old) => {
      if (!old) return []
      return [...old, { ...newCategory }]
    })
    return { id: newCategory.id, label: newCategory.name }
  }

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        e.stopPropagation()
        await form.handleSubmit()
      }}
    >
      <h2 className="mb-4 text-xl font-semibold">
        {props.id ? "Edit ingredient" : "Add ingredient"}
      </h2>
      {error && (
        <p role="alert" className="alert alert-error mb-3">
          {error}
        </p>
      )}
      <fieldset disabled={createFoodItem.isPending || deleting}>
        <form.AppField name="name">
          {(field) => <field.TextField label="Item-Name" />}
        </form.AppField>
        <form.AppField name="details">
          {(field) => (
            <field.TextField label="Details (e.g. raw, canned, frozen)" />
          )}
        </form.AppField>
        <form.AppField name="description">
          {(field) => <field.TextField label="Description" />}
        </form.AppField>
        <form.AppField name="multiples">
          {(field) => (
            <field.NumberField
              label="Buyable in packs of"
              min={0.1}
              step={0.1}
            />
          )}
        </form.AppField>
        <form.AppField name="unit">
          {(field) => (
            <field.TextField
              label="Unit"
              placeholder="Can, Bag, pcs, L, g, ..."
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
        <form.AppField name="shoppingIgnore">
          {(field) => (
            <field.SwitchField
              label="Ignore on Shopping-List"
              className="mt-3"
            />
          )}
        </form.AppField>

        <form.AppForm>
          <form.SubscribeButton label="Save ingredient" />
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
                      : "Could not delete this ingredient.",
                  )
                } finally {
                  setDeleting(false)
                }
              }}
            >
              Delete ingredient
            </button>
          </form.AppForm>
        )}
      </fieldset>
    </form>
  )
}
