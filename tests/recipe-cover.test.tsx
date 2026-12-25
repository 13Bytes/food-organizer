// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { matchDraftIngredient } from "~/lib/ingredientKey"
import NewRecipe from "~/app/_components/newRecipe"
import EditRecipe from "~/app/_components/editRecipe"

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }))
vi.mock("next/dynamic", () => ({ default: () => () => null }))
vi.mock("~/app/_components/ingredientForm", () => ({ default: () => null }))
vi.mock("~/trpc/react", () => ({
  TRPCReactProvider: ({ children }: { children: React.ReactNode }) => children,
  api: {
    useUtils: () => ({}),
    recipes: {
      getRecipe: { useQuery: () => ({}) },
      getTags: {
        useQuery: () => ({ data: ["Lunch", "Not tested", "Brunch"] }),
      },
      createRecipe: { useMutation: () => ({}) },
      updateRecipe: { useMutation: () => ({}) },
    },
    foodItems: { getAllFoodItems: { useQuery: () => ({ data: [] }) } },
  },
}))
vi.mock("@vercel/blob/client", () => ({
  upload: vi.fn(async () => ({ url: "https://example.com/cover.jpg" })),
}))

afterEach(cleanup)

it("suggests household tags for the current entry and normalizes free text", () => {
  render(<EditRecipe />)
  const input = screen.getByLabelText(
    "Tags (comma-separated)",
  ) as HTMLInputElement
  fireEvent.change(input, { target: { value: "LUNCH, teS" } })
  expect(screen.queryByRole("button", { name: "Lunch" })).toBeNull()
  fireEvent.click(screen.getByRole("button", { name: "Not tested" }))
  expect(input.value).toBe("Lunch, Not tested, ")
  expect(document.activeElement).toBe(input)
  expect(screen.queryByRole("button", { name: "Not tested" })).toBeNull()
  fireEvent.change(input, {
    target: { value: input.value + "QUICK   MEAL, lunch" },
  })
  fireEvent.blur(input)
  expect(input.value).toBe("Lunch, Not tested, Quick meal")
  fireEvent.click(screen.getByRole("button", { name: "Brunch" }))
  expect(input.value).toBe("Lunch, Not tested, Quick meal, Brunch, ")
  fireEvent.change(input, {
    target: {
      value: "Lunch, br, Quick meal",
      selectionStart: 9,
      selectionEnd: 9,
    },
  })
  fireEvent.click(screen.getByRole("button", { name: "Brunch" }))
  expect(input.value).toBe("Lunch, Brunch, Quick meal, ")
})

it("previews a cover, keeps it after an invalid replacement and allows removal", async () => {
  const { container } = render(<EditRecipe />)
  const input = screen.getByLabelText("Cover image", { selector: "input" })
  const choose = (type: string) =>
    fireEvent.change(input, {
      target: { files: [new File(["photo"], "cover.jpg", { type })] },
    })
  choose("image/jpeg")
  await waitFor(() =>
    expect(container.querySelector("img")?.src).toBe(
      "https://example.com/cover.jpg",
    ),
  )
  choose("image/gif")
  await screen.findByText("Choose a JPEG, PNG, or WebP image up to 5 MB.")
  expect(container.querySelector("img")?.src).toBe(
    "https://example.com/cover.jpg",
  )
  fireEvent.click(screen.getByRole("button", { name: "Remove cover image" }))
  expect(container.querySelector("img")).toBeNull()
})

it("defaults to Personal and keeps the draft when switching to Family without sharing back", async () => {
  render(
    <NewRecipe
      defaultId="personal"
      active="family"
      groups={[
        { id: "family", name: "Family" },
        { id: "personal", name: "Personal" },
        { id: "friends", name: "Friends" },
      ]}
    />,
  )
  const select = () =>
    screen.getByRole<HTMLSelectElement>("combobox", { name: "Saved in" })
  expect(select().value).toBe("personal")
  expect(select().options).toHaveLength(2)
  fireEvent.change(screen.getByLabelText("Tags (comma-separated)"), {
    target: { value: "Dinner" },
  })
  fireEvent.click(screen.getByRole("checkbox", { name: "Family" }))
  fireEvent.click(screen.getByRole("checkbox", { name: "Friends" }))
  fireEvent.change(select(), { target: { value: "family" } })
  await waitFor(() => expect(select().value).toBe("family"))
  expect(
    screen.getByLabelText<HTMLInputElement>("Tags (comma-separated)").value,
  ).toBe("Dinner")
  expect(screen.queryByRole("checkbox", { name: "Family" })).toBeNull()
  expect(
    screen.getByRole<HTMLInputElement>("checkbox", { name: "Personal" })
      .checked,
  ).toBe(false)
  expect(
    screen.getByRole<HTMLInputElement>("checkbox", { name: "Friends" }).checked,
  ).toBe(true)
})

it("remaps a draft only to an unambiguous ingredient with the same unit and details", () => {
  const source = { id: "old", name: "Rice", details: "Brown", unit: "g" }
  const local = { ...source, id: "local", name: " rice " }
  expect(matchDraftIngredient(source, [local])).toBe(local)
  expect(
    matchDraftIngredient(source, [local, { ...local, id: "other" }]),
  ).toBeUndefined()
  expect(
    matchDraftIngredient(source, [
      { ...local, unit: "kg" },
      { ...local, details: "White" },
    ]),
  ).toBeUndefined()
  expect(matchDraftIngredient(source, [source, local])).toBe(source)
})
