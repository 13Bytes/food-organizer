// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"
import { LanguageSwitch, LocaleProvider } from "~/i18n/client"
import { translations } from "~/i18n/messages"
import { getI18n } from "~/i18n/server"
import de from "~/i18n/de.json"
import { MealExample } from "~/app/_components/mealExample"
import { Header } from "~/app/_components/header"
import AccountPage from "~/app/me/page"
import { MenuItems } from "~/app/_components/headerMenuItems"
import { FieldErrors } from "~/app/_components/requestState"

const cookie = vi.hoisted(() => vi.fn())
vi.mock("next/headers", () => ({ cookies: async () => ({ get: cookie }) }))
vi.mock("next/navigation", () => ({
  usePathname: () => "/me",
  useRouter: () => ({ refresh: vi.fn() }),
}))
vi.mock("@clerk/nextjs", () => ({ useClerk: () => ({ signOut: vi.fn() }) }))
vi.mock("@tanstack/react-query", () => ({ useQueryClient: () => ({}) }))
vi.mock("~/trpc/react", () => ({
  api: {
    useUtils: () => ({}),
    list: { getRecipeChanges: { useSubscription: vi.fn() } },
    users: { getMe: { useQuery: () => ({ data: null }) } },
  },
}))

afterEach(cleanup)

it.each([
  ["de", "Rezepte"],
  ["en", "Recipes"],
  ["unknown", "Recipes"],
  [undefined, "Recipes"],
])("resolves the language cookie %s per request", async (value, expected) => {
  cookie.mockReturnValue({ value })
  expect((await getI18n()).t("Recipes")).toBe(expected)
})

it("localizes navigation, example content, controls and validation", () => {
  render(
    <LocaleProvider locale="de">
      <LanguageSwitch />
      <MenuItems />
      <MealExample />
      <FieldErrors id="errors" errors={[{ message: "Name is required" }]} />
    </LocaleProvider>,
  )
  expect(
    screen.getByRole<HTMLSelectElement>("combobox", { name: "Sprache" }).value,
  ).toBe("de")
  expect(
    screen.getByRole("link", { name: "Rezepte" }).getAttribute("href"),
  ).toBe("/recipes")
  expect(
    screen.getByRole("link", { name: "Profil" }).getAttribute("href"),
  ).toBe("/me")
  expect(screen.queryByRole("link", { name: "Haushalt" })).toBeNull()
  expect(screen.getByRole("heading", { name: "Einkaufsliste" })).toBeTruthy()
  expect(screen.getByText("Kirschtomaten")).toBeTruthy()
  expect(screen.getByRole("alert").textContent).toBe(
    "Bitte gib einen Namen ein.",
  )
})

it("keeps all placeholders and inserts names without translating them", () => {
  const placeholders = (value: string) => value.match(/\{\w+\}/g)?.sort() ?? []
  for (const [key, value] of Object.entries(de)) {
    expect(value.trim()).not.toBe("")
    expect(placeholders(value), key).toEqual(placeholders(key))
  }
  expect(translations("de").t("Edit {name}", { name: "Shopping list" })).toBe(
    "Shopping list bearbeiten",
  )
})

it.each([true, false])(
  "keeps Profile available without a signed-in language selector (member %s)",
  async (member) => {
    cookie.mockReturnValue({ value: "en" })
    render(await Header({ signedIn: true, member }))
    expect(
      screen.getByRole("link", { name: "Profile" }).getAttribute("href"),
    ).toBe("/me")
    expect(screen.queryByRole("combobox", { name: "Language" })).toBeNull()
    expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull()
  },
)

it("shows language settings and sign-out on Profile before joining a household", () => {
  render(<AccountPage />)
  expect(screen.getByRole("button", { name: "Sign out" })).toBeTruthy()
  expect(screen.getByRole("combobox", { name: "Language" })).toBeTruthy()
  expect(
    screen.getByRole("link", { name: "Set up household" }).getAttribute("href"),
  ).toBe("/group")
})

it("keeps the language selector in the visitor header", async () => {
  cookie.mockReturnValue({ value: "en" })
  render(await Header({ signedIn: false, member: false }))
  expect(screen.getByRole("combobox", { name: "Language" })).toBeTruthy()
  expect(screen.queryByRole("link", { name: "Profile" })).toBeNull()
})
