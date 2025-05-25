"use client";
import { formOptions } from "@tanstack/react-form";
import { useEffect, useMemo } from "react";
import { useAppForm } from "~/server/forms/forms";
import { api, type RouterInputs, type RouterOutputs } from "~/trpc/react";
import type { zIdType } from "~/types/generalZod";
import { zUpsertCustomListItem, type zUpsertCustomListItemType } from "~/types/validators";


export default function CustomShoppingItemForm(props:
  {
    id?: zIdType,
    initialData?: zUpsertCustomListItemType,
    finishAction?: () => void,
    deleteAction?: (id: zIdType) => void
  }) {
  const hasNoId = (!props.id)
  const apiUtils = api.useUtils();

  const upsertCustomListItem = api.list.upsertCustomListItem.useMutation();
  const getAllCategories = api.categories.getAll.useQuery();
  const newCategoryRequest = api.categories.addCategroy.useMutation()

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
  }));

  const createNewCategory = async (name: string) => {
    const newCategory = await newCategoryRequest.mutateAsync({ name });
    void apiUtils.categories.invalidate();
    apiUtils.categories.getAll.setData(undefined, (old) => {
      if (!old) return [];
      return [...old, { ...newCategory }];
    })
    return { id: newCategory.id, label: newCategory.name };
  }

  const formOpts = formOptions({
    defaultValues: initialData,
    validators: {
      onChange: zUpsertCustomListItem,
    },
    onSubmit: ({ value }: { value: zUpsertCustomListItemType }) => {
      upsertCustomListItem.mutate({ ...value, id: props.id }, {
        onSuccess() {
          props.finishAction?.()
          void apiUtils.list.invalidate()
        },
      })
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
      <form.AppField name="name">
        {(field) => <field.TextField label="Name" />}
      </form.AppField>
      <form.AppField name="details">
        {(field) => <field.TextField label="Details" placeholder="Optional" />}
      </form.AppField>
      <form.AppField name="quantity">
        {(field) => <field.NumberField label="Quantity" min={0} step={0.1} />}
      </form.AppField>
      <form.AppField name="unit">
        {(field) => <field.TextField label="Unit" placeholder="Optional: e.g: Can, Bag, pcs, L, g, ..." />}
      </form.AppField>
      <form.AppField name="categoryId">
        {(field) => <field.SelectorFieldAutocomplete label="Category" options={allCategories} createNewItem={createNewCategory} />}
      </form.AppField>

      <form.AppForm>
        <form.SubscribeButton label="Submit" />
      </form.AppForm>
      {!hasNoId && props.deleteAction &&
        <form.AppForm>
          <button className="btn btn-warning btn-xs btn-outline mt-2 absolute right-3" onClick={(e) => { e.preventDefault(); props.deleteAction!(props.id!) }}>delete</button>
        </form.AppForm>
      }
    </form>
  );
}
