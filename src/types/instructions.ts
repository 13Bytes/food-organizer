import { z } from "zod";

export type InstructionListItem = { content: string; items?: (InstructionListItem | string)[]; meta?: { checked?: boolean } };
const text = z.string().max(50_000);
const listItem: z.ZodType<InstructionListItem | string> = z.lazy(() => z.union([
  text,
  z.object({ content: text, items: z.array(listItem).max(500).optional(), meta: z.object({ checked: z.boolean().optional() }).optional() }),
]));
const block = z.discriminatedUnion("type", [
  z.object({ type: z.literal("paragraph"), data: z.object({ text }) }),
  z.object({ type: z.literal("header"), data: z.object({ text, level: z.number().int().min(1).max(6).optional() }) }),
  z.object({ type: z.literal("list"), data: z.object({ style: z.enum(["ordered", "unordered", "checklist"]), items: z.array(listItem).max(500) }) }),
  z.object({ type: z.literal("image"), data: z.object({ file: z.object({ url: z.string().url().refine(url => /^https:\/\//i.test(url), "Image URLs must use HTTPS.") }), caption: text.optional() }) }),
]);
export const instructionsDocument = z.object({ blocks: z.array(block).max(500), version: z.string().max(64).optional(), time: z.number().optional() });
export type InstructionsDocument = z.infer<typeof instructionsDocument>;

/** Bound nesting before schema recursion, including malicious documents. */
export function parseInstructions(value: string): InstructionsDocument | null {
  if (!value.trim()) return { blocks: [] };
  if (value.length > 1_000_000) return null;
  try {
    let depth = 0;
    let insideString = false;
    let escaped = false;
    for (const char of value) {
      if (insideString) {
        if (escaped) escaped = false;
        else if (char === "\\") escaped = true;
        else if (char === '"') insideString = false;
      } else if (char === '"') insideString = true;
      else if (char === "{" || char === "[") { if (++depth > 30) return null; }
      else if (char === "}" || char === "]") depth--;
    }
    const result = instructionsDocument.safeParse(JSON.parse(value) as unknown);
    return result.success ? result.data : null;
  } catch { return null; }
}

export const zInstructions = z.string().max(1_000_000).refine(value => parseInstructions(value) !== null, "Recipe instructions are invalid. Use paragraphs, headings, lists, or HTTPS images.");
