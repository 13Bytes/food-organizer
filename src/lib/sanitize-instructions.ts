import { safeRichText } from "./safe-rich-text"
import {
  parseInstructions,
  type InstructionListItem,
  type InstructionsDocument,
} from "~/types/instructions"

function sanitizeListItem(
  item: InstructionListItem | string,
): InstructionListItem | string {
  if (typeof item === "string") return safeRichText(item)
  return {
    ...item,
    content: safeRichText(item.content),
    ...(item.items ? { items: item.items.map(sanitizeListItem) } : {}),
  }
}

/** Tool constructors can assign saved text directly to innerHTML before EditorJS
 * performs its save-time sanitization. Clean every HTML-bearing field first.
 * Parsing bounds the document's nesting and permits only HTTPS image sources.
 */
export function prepareInstructions(
  value: string,
): InstructionsDocument | null {
  const parsed = parseInstructions(value)
  if (!parsed) return null
  return {
    ...parsed,
    blocks: parsed.blocks.map((block) => {
      switch (block.type) {
        case "paragraph":
        case "header":
          return {
            ...block,
            data: { ...block.data, text: safeRichText(block.data.text) },
          }
        case "list":
          return {
            ...block,
            data: {
              ...block.data,
              items: block.data.items.map(sanitizeListItem),
            },
          }
        case "image":
          return {
            ...block,
            data: {
              ...block.data,
              ...(block.data.caption !== undefined
                ? { caption: safeRichText(block.data.caption) }
                : {}),
            },
          }
      }
    }),
  }
}
