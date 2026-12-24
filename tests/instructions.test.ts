import { describe, expect, it } from "vitest"
import { parseInstructions } from "~/types/instructions"
import { safeRichText } from "~/lib/safe-rich-text"
import { prepareInstructions } from "~/lib/sanitize-instructions"

describe("recipe instruction safety", () => {
  it("retains normal rich text and strips scripts, handlers, and unsafe links", () => {
    const html = safeRichText(
      '<strong>Mix</strong><script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:alert(1)">click</a>',
    )
    expect(html).toContain("<strong>Mix</strong>")
    expect(html).not.toMatch(/script|onerror|javascript|<img/)
  })
  it("supports old and new EditorJS lists", () => {
    const document = parseInstructions(
      JSON.stringify({
        blocks: [
          {
            type: "list",
            data: {
              style: "ordered",
              items: ["Mix", { content: "Bake", items: [] }],
            },
          },
        ],
      }),
    )
    expect(document?.blocks).toHaveLength(1)
  })
  it("rejects malformed, unsupported, excessive nesting and unsafe media documents", () => {
    expect(parseInstructions("not json")).toBeNull()
    expect(
      parseInstructions(
        JSON.stringify({ blocks: [{ type: "html", data: { text: "bad" } }] }),
      ),
    ).toBeNull()
    expect(
      parseInstructions(
        JSON.stringify({
          blocks: [
            { type: "image", data: { file: { url: "javascript:alert(1)" } } },
          ],
        }),
      ),
    ).toBeNull()
    expect(parseInstructions("[".repeat(100) + "]".repeat(100))).toBeNull()
  })

  it("sanitizes every HTML field before editor tools can render it", () => {
    const malicious =
      '<b>Keep bold</b><img src=x onerror=alert(1)><svg onload=alert(1)></svg><script>alert(1)</script><a href="javascript:alert(1)">link</a>'
    const value = JSON.stringify({
      blocks: [
        { type: "paragraph", data: { text: malicious } },
        { type: "header", data: { text: malicious, level: 2 } },
        {
          type: "list",
          data: {
            style: "checklist",
            items: [
              malicious,
              {
                content: malicious,
                meta: { checked: true },
                items: [{ content: malicious, items: [malicious] }],
              },
            ],
          },
        },
        {
          type: "image",
          data: {
            file: { url: "https://images.example.test/meal.png" },
            caption: malicious,
          },
        },
      ],
    })
    const prepared = prepareInstructions(value)
    const output = JSON.stringify(prepared)
    expect(output).not.toMatch(/onerror|onload|javascript:|<script|<svg|<img/)
    expect(output.match(/<b>Keep bold<\/b>/g)).toHaveLength(7)
    expect(prepared?.blocks[1]).toMatchObject({
      type: "header",
      data: { level: 2 },
    })
    expect(prepared?.blocks[2]).toMatchObject({
      type: "list",
      data: {
        style: "checklist",
        items: [expect.any(String), { meta: { checked: true } }],
      },
    })
    expect(prepared?.blocks[3]).toMatchObject({
      type: "image",
      data: { file: { url: "https://images.example.test/meal.png" } },
    })
    expect(prepareInstructions(output)).toEqual(prepared)
  })

  it("removes encoded and control-character JavaScript URLs while retaining safe links", () => {
    const prepared = prepareInstructions(
      JSON.stringify({
        blocks: [
          {
            type: "paragraph",
            data: {
              text: '<a href="jav&#x61;script:alert(1)">one</a><a href="java\nscript:alert(2)">two</a><a href="//evil.test">three</a><a href="https://example.test/recipe">Recipe</a>',
            },
          },
        ],
      }),
    )
    const output = JSON.stringify(prepared)
    expect(output).not.toMatch(/javascript|java\\nscript|evil\.test/)
    expect(output).toContain("https://example.test/recipe")
    expect(output).toContain("noopener noreferrer")
  })

  it("keeps malformed documents unavailable instead of silently discarding saved content", () => {
    expect(prepareInstructions("not json")).toBeNull()
    expect(
      prepareInstructions(
        JSON.stringify({
          blocks: [
            {
              type: "image",
              data: { file: { url: "data:image/svg+xml,unsafe" } },
            },
          ],
        }),
      ),
    ).toBeNull()
    expect(prepareInstructions("")).toEqual({ blocks: [] })
  })
})
