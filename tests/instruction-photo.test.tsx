// @vitest-environment jsdom
import { createRef } from "react"
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import Editor, { type EditorHandle } from "~/app/_components/editor"
import RecipeInstructions from "~/app/_components/recipeInstructions"

vi.mock("@vercel/blob/client", () => ({
  upload: vi.fn(async () => ({ url: "https://example.com/dough.jpg" })),
}))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("saves a toolbar photo between the selected step and the next step", async () => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }))
  Object.defineProperty(document, "queryCommandState", {
    configurable: true,
    value: () => false,
  })
  const ref = createRef<EditorHandle>()
  const value = JSON.stringify({
    blocks: ["Mix", "Bake"].map((text) => ({
      type: "paragraph",
      data: { text },
    })),
  })
  const editor = render(<Editor editorRef={ref} value={value} />)
  const button = await screen.findByRole(
    "button",
    { name: "Photo" },
    { timeout: 4000 },
  )
  window.getSelection()?.selectAllChildren(screen.getByText("Mix"))
  fireEvent(document, new Event("selectionchange"))
  fireEvent.click(button)
  const input = screen.getByLabelText("Choose instruction photo")
  fireEvent.change(input, {
    target: {
      files: [new File(["photo"], "dough.jpg", { type: "image/jpeg" })],
    },
  })
  await waitFor(() =>
    expect(editor.container.querySelector(".image-tool")).toBeTruthy(),
  )
  const saved = await ref.current!.read()
  editor.unmount()
  const reopened = render(<Editor editorRef={ref} value={saved} />)
  await screen.findByRole("button", { name: "Photo" })
  const updated = await ref.current!.read()
  reopened.unmount()
  const recipe = render(<RecipeInstructions value={updated} />)
  expect(
    [...recipe.container.querySelectorAll("p,img")].map(
      (node) => node.getAttribute("src") ?? node.textContent,
    ),
  ).toEqual(["Mix", "https://example.com/dough.jpg", "Bake"])
})
