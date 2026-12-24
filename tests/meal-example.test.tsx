// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, expect, it } from "vitest"
import { MealExample } from "~/app/_components/mealExample"

afterEach(cleanup)
it("scales all quantities and preserves checked ingredients when servings change", async () => {
  const user = userEvent.setup()
  render(<MealExample />)
  const pasta = screen.getByRole<HTMLInputElement>("checkbox", {
    name: /Farfalle/,
  })
  await user.click(pasta)
  await user.click(screen.getByRole("button", { name: "Increase servings" }))
  expect(pasta.checked).toBe(true)
  for (const amount of [300, 225, 75])
    expect(screen.getByText(amount + " g")).toBeTruthy()
  const less = screen.getByRole<HTMLButtonElement>("button", {
    name: "Decrease servings",
  })
  await user.click(less)
  await user.click(less)
  expect(less.disabled).toBe(true)
  expect(screen.getByText("100 g")).toBeTruthy()
})
