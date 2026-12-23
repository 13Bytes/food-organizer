// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import Recipes from "~/app/recipes/page"

const calls = vi.hoisted(() => ({
  archive: vi.fn(async () => ({ id: "pasta" })),
  restore: vi.fn(async () => ({ id: "pasta" })),
  invalidate: vi.fn(async () => undefined),
}))

vi.mock("~/trpc/react", () => ({
  api: {
    useUtils: () => ({ recipes: { invalidate: calls.invalidate } }),
    recipes: {
      getAllRecipes: {
        useQuery: ({
          includeIngredients,
        }: {
          includeIngredients: boolean
        }) => ({
          data: [
            {
              id: "pasta",
              name: "Quick pasta",
              servings: 2,
              description: "Dinner",
              totalTimeMin: 30,
              recipeItems: includeIngredients
                ? [{ foodItem: { name: "Tomatoes" } }]
                : [],
              meals: [{ id: "meal" }],
            },
            {
              id: "pie",
              name: "Tomato pie",
              servings: 3,
              description: "Dinner",
              totalTimeMin: 45,
              recipeItems: [],
              meals: [],
            },
          ],
        }),
      },
      archiveRecipe: { useMutation: () => ({ mutateAsync: calls.archive }) },
      restoreRecipe: { useMutation: () => ({ mutateAsync: calls.restore }) },
      duplicateRecipe: { useMutation: () => ({ mutateAsync: vi.fn() }) },
    },
  },
}))

afterEach(cleanup)

it("combines multi-word ingredient search with time and meal filters, then clears them", () => {
  render(<Recipes />)
  const search = screen.getByRole("searchbox", { name: "Search recipes" })
  fireEvent.change(search, { target: { value: " TOMATO    quick " } })
  expect(screen.queryByText("Tomato pie")).toBeNull()
  expect(screen.getByText("Quick pasta")).toBeTruthy()
  fireEvent.click(screen.getByRole("button", { name: "Clear search" }))
  expect(document.activeElement).toBe(search)
  expect(screen.getByText("Tomato pie")).toBeTruthy()
  fireEvent.click(screen.getByRole("button", { name: "30 min or less" }))
  expect(screen.queryByText("Tomato pie")).toBeNull()
  expect(screen.getByText("Quick pasta")).toBeTruthy()
  fireEvent.change(search, { target: { value: "pie" } })
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }))
  expect(screen.getByText("Tomato pie")).toBeTruthy()
  fireEvent.click(screen.getByRole("button", { name: /Planned · next 7 days/ }))
  expect(screen.queryByText("Tomato pie")).toBeNull()
})

it("undoes an archive for the same recipe and refreshes the library", async () => {
  render(<Recipes />)
  fireEvent.click(screen.getByRole("button", { name: "Archive Quick pasta" }))
  const undo = await screen.findByRole("button", { name: "Undo" })
  expect(calls.archive).toHaveBeenCalledWith({ id: "pasta" })
  fireEvent.click(undo)
  await waitFor(() => expect(calls.invalidate).toHaveBeenCalledTimes(2))
  expect(calls.restore).toHaveBeenCalledWith({ id: "pasta" })
})
