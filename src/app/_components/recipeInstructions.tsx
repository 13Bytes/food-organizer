"use client"
import { useI18n } from "~/i18n/client"
import { safeRichText } from "~/lib/safe-rich-text"
import {
  parseInstructions,
  type InstructionListItem,
} from "~/types/instructions"

function ItemText({ item }: { item: InstructionListItem | string }) {
  return (
    <span
      dangerouslySetInnerHTML={{
        __html: safeRichText(typeof item === "string" ? item : item.content),
      }}
    />
  )
}

function Items({
  items,
  style,
}: {
  items: (InstructionListItem | string)[]
  style: "ordered" | "unordered" | "checklist"
}) {
  const Tag = style === "ordered" ? "ol" : "ul"
  return (
    <Tag className={style === "checklist" ? "recipe-checklist" : undefined}>
      {items.map((item, index) => (
        <li key={index}>
          {style === "checklist" ? (
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                defaultChecked={typeof item !== "string" && item.meta?.checked}
                className="checkbox checkbox-primary checkbox-sm mt-1 shrink-0"
              />
              <ItemText item={item} />
            </label>
          ) : (
            <ItemText item={item} />
          )}
          {typeof item !== "string" && !!item.items?.length && (
            <Items items={item.items} style={style} />
          )}
        </li>
      ))}
    </Tag>
  )
}

/** Viewing a recipe does not download or initialize the editing toolchain. */
export default function RecipeInstructions({ value }: { value: string }) {
  const { t } = useI18n()

  const document = parseInstructions(value)
  if (!document)
    return (
      <p role="alert">
        {t(
          "These instructions could not be displayed. Edit the recipe to repair them.",
        )}
      </p>
    )
  if (!document.blocks.length)
    return (
      <p className="text-base-content/75">
        {t("No instructions yet. Add the steps when you edit this recipe.")}
      </p>
    )
  return (
    <div className="recipe-copy text-base-content max-w-none">
      {document.blocks.map((block, index) => {
        if (block.type === "paragraph")
          return (
            <p
              key={index}
              dangerouslySetInnerHTML={{
                __html: safeRichText(block.data.text),
              }}
            />
          )
        if (block.type === "header") {
          const Heading =
            (["h1", "h2", "h3", "h4", "h5", "h6"] as const)[
              (block.data.level ?? 2) - 1
            ] ?? "h2"
          return (
            <Heading
              key={index}
              dangerouslySetInnerHTML={{
                __html: safeRichText(block.data.text),
              }}
            />
          )
        }
        if (block.type === "list")
          return (
            <Items
              key={index}
              items={block.data.items}
              style={block.data.style}
            />
          )
        return (
          <figure key={index}>
            {/* User-uploaded images may use different Blob storage domains. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={block.data.file.url}
              alt={sanitizeCaption(block.data.caption ?? t("Recipe step"))}
              loading="lazy"
              className="h-auto max-w-full rounded-lg"
            />
            {block.data.caption && (
              <figcaption
                dangerouslySetInnerHTML={{
                  __html: safeRichText(block.data.caption),
                }}
              />
            )}
          </figure>
        )
      })}
    </div>
  )
}

function sanitizeCaption(value: string) {
  return value.replace(/<[^>]*>/g, "")
}
