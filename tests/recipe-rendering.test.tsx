// @vitest-environment jsdom
import { render, cleanup, screen } from "@testing-library/react"
import { afterEach, expect, it } from "vitest"
import RecipeInstructions from "~/app/_components/recipeInstructions"
import { prepareInstructions } from "~/lib/sanitize-instructions"
afterEach(cleanup)

it("shows saved heading levels, emphasis, links and numbered steps", () => {
  const value = JSON.stringify({
    blocks: [
      { type: "header", data: { text: "Sauce", level: 3 } },
      {
        type: "paragraph",
        data: {
          text: '<b>Mix</b> <i>slowly</i> <u>until</u> <strike>boiling</strike> <a href="https://example.com">guide</a>',
        },
      },
      {
        type: "list",
        data: {
          style: "ordered",
          items: ["Stir", { content: "Serve", items: ["Add basil"] }],
        },
      },
    ],
  })
  const { container } = render(
    <RecipeInstructions value={JSON.stringify(prepareInstructions(value))} />,
  )
  expect(screen.getByRole("heading", { level: 3 }).textContent).toBe("Sauce")
  expect(container.querySelectorAll("p b,p i,p u,p strike")).toHaveLength(4)
  expect(container.querySelector("ol li ol li")?.textContent).toBe("Add basil")
  expect(screen.getByRole("link").getAttribute("href")).toBe(
    "https://example.com",
  )
})
it("renders checklist state and strips unsafe pasted markup", () => {
  const { container } = render(
    <RecipeInstructions
      value={JSON.stringify({
        blocks: [
          {
            type: "list",
            data: {
              style: "checklist",
              items: [
                {
                  content: "<b>Prep</b><script>bad()</script>",
                  meta: { checked: true },
                },
                "Cook",
              ],
            },
          },
        ],
      })}
    />,
  )
  expect(
    screen.getAllByRole<HTMLInputElement>("checkbox").map((e) => e.checked),
  ).toEqual([true, false])
  expect(container.querySelector("script")).toBeNull()
})
