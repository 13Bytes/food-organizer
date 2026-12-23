"use client"
import { api } from "~/trpc/react"

export function useCategoryOptions() {
  const categories = api.categories.getAll.useQuery()
  const create = api.categories.addCategory.useMutation()
  const utils = api.useUtils()
  async function createNewCategory(name: string) {
    const category = await create.mutateAsync({ name })
    await utils.categories.invalidate()
    return { id: category.id, label: category.name }
  }
  return {
    allCategories: (categories.data ?? []).map(({ id, name }) => ({
      id,
      label: name,
    })),
    createNewCategory,
  }
}
