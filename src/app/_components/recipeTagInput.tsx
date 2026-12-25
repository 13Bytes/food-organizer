"use client"

import { useId, useRef, useState } from "react"
import { useI18n } from "~/i18n/client"
import { recipeTags } from "~/lib/recipeTags"
import { api } from "~/trpc/react"
import { FieldErrors } from "./requestState"

export default function RecipeTagInput({
  value,
  onChange,
  onBlur,
  errors,
}: {
  value: string
  onChange: (value: string) => void
  onBlur: () => void
  errors: unknown[]
}) {
  const { t } = useI18n()
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [editingIndex, setEditingIndex] = useState<number>()
  const { data: tags = [] } = api.recipes.getTags.useQuery()
  const parts = value.split(",")
  const index = editingIndex ?? parts.length
  const query = recipeTags(parts[index])[0]?.toLowerCase() ?? ""
  const entered = recipeTags(value)
  const suggestions = tags
    .filter(
      (tag) => !entered.includes(tag) && tag.toLowerCase().includes(query),
    )
    .sort(
      (a, b) =>
        Number(b.toLowerCase().startsWith(query)) -
        Number(a.toLowerCase().startsWith(query)),
    )
    .slice(0, 5)

  function choose(tag: string) {
    parts[index] = tag
    const next = recipeTags(parts.join(",")).join(", ") + ", "
    onChange(next)
    setEditingIndex(undefined)
    input.current?.focus()
  }

  return (
    <div
      className="my-3"
      onBlur={(event) => {
        if (event.currentTarget.contains(event.relatedTarget)) return
        const normalized = entered.join(", ")
        if (normalized !== value) onChange(normalized)
        setEditingIndex(undefined)
        onBlur()
      }}
    >
      <label htmlFor={id} className="mb-1 block font-medium">
        {t("Tags (comma-separated)")}
      </label>
      <input
        ref={input}
        id={id}
        name="tags"
        className="input w-full"
        autoComplete="off"
        placeholder={t("Breakfast, Main course, Not tested")}
        value={value}
        aria-invalid={errors.length > 0}
        aria-describedby={errors.length ? id + "-errors" : undefined}
        onChange={(event) => {
          const { value, selectionStart } = event.target
          setEditingIndex(
            value.slice(0, selectionStart ?? value.length).split(",").length -
              1,
          )
          onChange(value)
        }}
      />
      <FieldErrors id={id + "-errors"} errors={errors} />
      {suggestions.length > 0 && (
        <div className="mt-2 flex flex-col gap-1">
          <div className="text-xs opacity-60">{t("Suggested tags")}</div>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((tag) => (
              <button
                type="button"
                key={tag}
                className="btn btn-sm btn-soft btn-primary h-auto max-w-full py-2 wrap-anywhere"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(tag)}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
