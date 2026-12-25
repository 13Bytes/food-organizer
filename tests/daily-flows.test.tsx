// @vitest-environment jsdom
import { Suspense } from "react"
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  saveMeal: vi.fn(),
  review: vi.fn(),
  shared: false,
  loadMeals: vi.fn(),
  saveCustom: vi.fn(),
  saveIngredient: vi.fn(),
  buy: vi.fn(),
  invalidate: vi.fn(async () => undefined),
  ingredients: [] as Record<string, unknown>[],
  categories: [] as { id: string; name: string }[],
  itemsToBuy: [] as Record<string, unknown>[],
  subscription: vi.fn(),
}))
vi.mock("next/dynamic", async () => {
  const React = await import("react")
  return {
    default: (loader: () => Promise<{ default: React.ComponentType }>) =>
      React.lazy(loader),
  }
})
vi.mock("~/trpc/react", () => {
  const query = (data: unknown) => ({
    data,
    isLoading: false,
    isFetching: false,
    error: null,
    refetch: vi.fn(),
  })
  const mutation = (mutateAsync = vi.fn()) => ({
    mutateAsync,
    isPending: false,
  })
  const utility = {
    invalidate: mocks.invalidate,
    getAll: { setData: vi.fn() },
    getShoppingList: { invalidate: mocks.invalidate },
  }
  return {
    api: {
      useUtils: () => ({
        meals: { ...utility, review: { fetch: mocks.review } },
        recipes: utility,
        list: utility,
        categories: utility,
        foodItems: utility,
      }),
      groups: {
        getMyGroup: { useQuery: () => query({ timeZone: "Europe/Berlin" }) },
      },
      recipes: {
        getAllRecipes: {
          useQuery: () =>
            query([
              {
                id: "cm00000000000000000000001",
                name: "Pasta",
                shared: mocks.shared,
              },
            ]),
        },
      },
      meals: {
        getNextMeals: {
          useQuery: (range: unknown) => query(mocks.loadMeals(range)),
        },
        deleteMeal: { useMutation: () => mutation() },
        upsertMeal: { useMutation: () => mutation(mocks.saveMeal) },
      },
      foodItems: {
        getAllFoodItems: { useQuery: () => query(mocks.ingredients) },
        createFoodItem: { useMutation: () => mutation(mocks.saveIngredient) },
        deleteFoodItem: { useMutation: () => mutation() },
      },
      categories: {
        getAll: { useQuery: () => query(mocks.categories) },
        addCategory: { useMutation: () => mutation() },
        updateCategory: { useMutation: () => mutation() },
        deleteCategory: { useMutation: () => mutation() },
      },
      list: {
        getShoppingList: {
          useQuery: () =>
            query({
              itemsToBuy: mocks.itemsToBuy,
              recentlyBought: [],
              customItems: [],
              startDate: "2026-09-05",
              days: 7,
              timeZone: "Europe/Berlin",
            }),
        },
        getShoppingChanges: {
          useSubscription: (...args: unknown[]) => {
            mocks.subscription(...args)
            return { status: "connecting" }
          },
        },
        addBoughtItems: { useMutation: () => mutation(mocks.buy) },
        checkCustomListItem: { useMutation: () => mutation() },
        unCheckCustomListItem: { useMutation: () => mutation() },
        removeBoughtItem: { useMutation: () => mutation() },
        deleteCustomListItem: { useMutation: () => mutation() },
        upsertCustomListItem: { useMutation: () => mutation(mocks.saveCustom) },
      },
    },
  }
})
import MealForm from "~/app/_components/mealForm"
import Calendar from "~/app/calendar/page"
import {
  addCalendarDays,
  dateKeyInZone,
  localDateTimeToInstant,
} from "~/lib/dates"
import CustomShoppingItemForm from "~/app/_components/customShoppingItemForm"
import IngredientForm from "~/app/_components/ingredientForm"
import IngredientsPage from "~/app/ingredients/page"
import ShoppingPage from "~/app/shopping/page"

afterEach(cleanup)
beforeEach(() => {
  mocks.loadMeals.mockReset()
  mocks.saveMeal.mockReset()
  mocks.review.mockReset()
  mocks.shared = false
  mocks.saveCustom.mockReset()
  mocks.saveIngredient.mockReset()
  mocks.buy.mockReset()
  mocks.ingredients = []
  mocks.categories = []
  mocks.itemsToBuy = []
})
const wrap = (component: React.ReactNode) => (
  <Suspense fallback={<p>Loading fields</p>}>{component}</Suspense>
)

describe("daily forms", () => {
  it("reviews missing ingredients before submitting a shared meal", async () => {
    const user = userEvent.setup()
    mocks.shared = true
    mocks.review.mockResolvedValue({
      version: "draft",
      rows: [
        {
          id: "rice",
          name: "Rice",
          matches: [],
          unit: "g",
          quantityPerServing: 50,
        },
        {
          id: "pepper",
          name: "Pepper",
          matches: [],
          unit: "g",
          quantityPerServing: 1,
        },
      ],
    })
    render(
      wrap(
        <MealForm
          timeZone="Europe/Berlin"
          initialData={{ recipeId: "cm00000000000000000000001", servings: 3 }}
        />,
      ),
    )
    const submit = await screen.findByRole("button", { name: "Save meal" })
    await user.click(submit)
    expect(await screen.findByText(/Rice.*150 g/)).toBeTruthy()
    expect(mocks.saveMeal).not.toHaveBeenCalled()
    await user.click(
      screen.getAllByLabelText("Add to household ingredients")[0]!,
    )
    await user.click(screen.getAllByLabelText("Shopping list only")[1]!)
    await user.click(submit)
    await waitFor(() =>
      expect(mocks.saveMeal).toHaveBeenCalledWith(
        expect.objectContaining({
          version: "draft",
          choices: { rice: "create", pepper: "manual" },
        }),
      ),
    )
  })

  it("navigates the household meal week and links directly to the recipe", async () => {
    const user = userEvent.setup()
    const zone = "Europe/Berlin"
    const today = dateKeyInZone(new Date(), zone)
    mocks.loadMeals.mockImplementation(
      ({ startDate }: { startDate: string }) =>
        startDate === today
          ? [
              {
                id: "m1",
                recipeId: "r1",
                recipe: { name: "Pasta" },
                servings: 1,
                datetime: localDateTimeToInstant(`${today}T18:00`, zone),
              },
            ]
          : [],
    )
    render(wrap(<Calendar />))
    expect(
      screen.getByRole("link", { name: "Pasta" }).getAttribute("href"),
    ).toBe("/recipes/r1")
    expect(
      screen.getByRole("button", { name: "Edit Pasta at 18:00" }),
    ).toBeTruthy()
    expect(
      screen.getAllByRole("button", { name: /^Add meal on/ }),
    ).toHaveLength(7)
    await user.click(screen.getByRole("button", { name: "Next week" }))
    expect(mocks.loadMeals).toHaveBeenLastCalledWith({
      startDate: addCalendarDays(today, 7),
      days: 7,
    })
    expect(screen.queryByText("Pasta")).toBeNull()
    await user.click(screen.getByRole("button", { name: "Today" }))
    expect(screen.getByText("Pasta")).toBeTruthy()
  })

  it("requires confirmation to delete a meal and lets the user cancel", async () => {
    const user = userEvent.setup()
    const remove = vi.fn()
    const id = "cm00000000000000000000002"
    render(
      wrap(
        <MealForm
          id={id}
          timeZone="Europe/Berlin"
          deleteAction={remove}
          initialData={{ recipeId: "cm00000000000000000000001", servings: 3 }}
        />,
      ),
    )
    await user.click(await screen.findByRole("button", { name: "Delete meal" }))
    await user.click(screen.getByRole("button", { name: "Cancel" }))
    expect(remove).not.toHaveBeenCalled()
    expect((screen.getByLabelText("Servings") as HTMLInputElement).value).toBe(
      "3",
    )
    await user.click(screen.getByRole("button", { name: "Delete meal" }))
    await user.click(screen.getByRole("button", { name: "Confirm deletion" }))
    expect(remove).toHaveBeenCalledWith(id)
    expect(mocks.saveMeal).not.toHaveBeenCalled()
  })

  it("rejects a skipped wall clock time and saves the corrected household time", async () => {
    const user = userEvent.setup()
    render(
      wrap(
        <MealForm
          timeZone="Europe/Berlin"
          initialData={{ recipeId: "cm00000000000000000000001" }}
        />,
      ),
    )
    const input = await screen.findByLabelText("Date and time")
    fireEvent.change(input, { target: { value: "2026-03-29T02:30" } })
    expect(await screen.findByText(/does not exist/)).toBeTruthy()
    await user.click(screen.getByRole("button", { name: "Save meal" }))
    expect(mocks.saveMeal).not.toHaveBeenCalled()
    fireEvent.change(input, { target: { value: "2026-03-29T03:30" } })
    await user.click(screen.getByRole("button", { name: "Save meal" }))
    await waitFor(() =>
      expect(mocks.saveMeal).toHaveBeenCalledWith(
        expect.objectContaining({ datetime: new Date("2026-03-29T01:30:00Z") }),
      ),
    )
  })

  it("keeps a failed meal save open with entered values and permits retry", async () => {
    const user = userEvent.setup()
    const finish = vi.fn()
    mocks.saveMeal
      .mockRejectedValueOnce(new Error("Connection lost"))
      .mockResolvedValueOnce({})
    render(
      wrap(
        <MealForm
          timeZone="Europe/Berlin"
          initialData={{
            recipeId: "cm00000000000000000000001",
            servings: 2,
            datetime: new Date("2026-09-05T16:30:00Z"),
          }}
          finishAction={finish}
        />,
      ),
    )
    await user.click(await screen.findByRole("button", { name: "Save meal" }))
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      "Connection lost",
    )
    expect((screen.getByLabelText("Servings") as HTMLInputElement).value).toBe(
      "2",
    )
    expect(finish).not.toHaveBeenCalled()
    await user.click(screen.getByRole("button", { name: "Save meal" }))
    await waitFor(() => expect(finish).toHaveBeenCalledOnce())
  })
  it("resets a new meal when the selected day changes without an ID change", async () => {
    const first = {
      recipeId: "cm00000000000000000000001",
      datetime: new Date("2026-09-05T16:30:00Z"),
    }
    const view = render(
      wrap(<MealForm timeZone="Europe/Berlin" initialData={first} />),
    )
    expect(
      ((await screen.findByLabelText("Date and time")) as HTMLInputElement)
        .value,
    ).toBe("2026-09-05T18:30")
    view.rerender(
      wrap(
        <MealForm
          timeZone="Europe/Berlin"
          initialData={{ ...first, datetime: new Date("2026-09-06T16:30:00Z") }}
        />,
      ),
    )
    await waitFor(() =>
      expect(
        (screen.getByLabelText("Date and time") as HTMLInputElement).value,
      ).toBe("2026-09-06T18:30"),
    )
  })
  it("waits for a custom item save and preserves its text on failure", async () => {
    const user = userEvent.setup()
    const finish = vi.fn()
    let rejectSave!: (error: Error) => void
    mocks.saveCustom.mockImplementation(
      () =>
        new Promise((_resolve, reject) => {
          rejectSave = reject
        }),
    )
    render(
      wrap(
        <CustomShoppingItemForm
          initialData={{ name: "Bread", quantity: 1 }}
          finishAction={finish}
        />,
      ),
    )
    const save = await screen.findByRole("button", { name: "Save item" })
    await user.click(save)
    await waitFor(() => expect((save as HTMLButtonElement).disabled).toBe(true))
    await act(async () => rejectSave(new Error("Save failed")))
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      "Save failed",
    )
    expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe(
      "Bread",
    )
    expect(finish).not.toHaveBeenCalled()
  })
  it("keeps the ingredient editor open when saving fails", async () => {
    const user = userEvent.setup()
    const finish = vi.fn()
    mocks.saveIngredient.mockRejectedValue(new Error("Ingredient failed"))
    render(wrap(<IngredientForm finishAction={finish} />))
    await user.type(await screen.findByLabelText("Ingredient name"), "Beans")
    await user.click(screen.getByRole("button", { name: "Save ingredient" }))
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      "Ingredient failed",
    )
    expect(
      (screen.getByLabelText("Ingredient name") as HTMLInputElement).value,
    ).toBe("Beans")
    expect(finish).not.toHaveBeenCalled()
  })
})

describe("daily lists", () => {
  it("searches ingredient details and keeps category exclusions after refetch", async () => {
    const user = userEvent.setup()
    mocks.categories = [{ id: "category-a", name: "Produce" }]
    mocks.ingredients = [
      {
        id: "ingredient-a",
        name: "Peas",
        details: "Frozen",
        description: "Green vegetables",
        multiples: 1,
        unit: "bag",
        categoryId: "category-a",
        category: mocks.categories[0],
      },
    ]
    const view = render(wrap(<IngredientsPage />))
    await user.type(
      await screen.findByLabelText("Search ingredients"),
      "frozen",
    )
    expect(screen.getByRole("button", { name: "Edit Peas" })).toBeTruthy()
    await user.click(screen.getByRole("button", { name: "Produce" }))
    expect(screen.queryByRole("button", { name: "Edit Peas" })).toBeNull()
    mocks.categories = [{ id: "category-a", name: "Fresh produce" }]
    view.rerender(wrap(<IngredientsPage />))
    expect(
      screen
        .getByRole("button", { name: "Fresh produce" })
        .getAttribute("aria-pressed"),
    ).toBe("false")
    expect(screen.queryByRole("button", { name: "Edit Peas" })).toBeNull()
  })
  it("uses one batch request and rolls checkbox state back after failure", async () => {
    const user = userEvent.setup()
    const foodItem = {
      id: "food-a",
      name: "Beans",
      unit: "can",
      multiples: 1,
      category: null,
    }
    mocks.itemsToBuy = [
      {
        id: "ingredient-a",
        mealId: "meal-a",
        meal: "Soup",
        quantity: 1,
        foodItem,
      },
      {
        id: "ingredient-b",
        mealId: "meal-b",
        meal: "Salad",
        quantity: 1,
        foodItem,
      },
    ]
    mocks.buy.mockRejectedValue(new Error("Purchase failed"))
    render(wrap(<ShoppingPage />))
    const check = await screen.findByRole("checkbox", {
      name: "Mark all Beans as bought",
    })
    await user.click(check)
    await screen.findByRole("alert")
    expect(mocks.buy).toHaveBeenCalledOnce()
    expect(mocks.buy).toHaveBeenCalledWith({
      items: [
        { recipeItemId: "ingredient-a", mealId: "meal-a" },
        { recipeItemId: "ingredient-b", mealId: "meal-b" },
      ],
    })
    expect((check as HTMLInputElement).checked).toBe(false)
    expect(screen.getByText(/refreshing every 30 seconds/)).toBeTruthy()
    expect(
      screen
        .getByText("For 2 planned meals")
        .parentElement?.hasAttribute("open"),
    ).toBe(false)
  })
})
