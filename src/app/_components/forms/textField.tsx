"use client"
import { useI18n } from "~/i18n/client"
import { useStore } from "@tanstack/react-form"
import { useId } from "react"
import { useFieldContext } from "~/server/forms/forms"
import { FieldErrors } from "../requestState"

export default function TextField({
  label,
  placeholder,
  suggestions,
  type = "text",
  autoComplete,
}: {
  label?: string
  placeholder?: string
  suggestions?: string[]
  type?: "text" | "tel"
  autoComplete?: string
}) {
  const { t } = useI18n()

  const field = useFieldContext<string | null | undefined>()
  const id = useId()
  const errors = useStore(
    field.store,
    (state) => state.meta.errors as unknown[],
  )
  return (
    <div className="my-3">
      <label className="mb-1 block font-medium" htmlFor={id}>
        {label ?? placeholder ?? t("Text")}
      </label>
      <input
        id={id}
        type={type}
        autoComplete={autoComplete}
        list={suggestions ? id + "-choices" : undefined}
        name={field.name}
        className="input w-full"
        value={field.state.value ?? ""}
        placeholder={placeholder}
        aria-invalid={errors.length > 0}
        aria-describedby={errors.length ? id + "-errors" : undefined}
        onBlur={field.handleBlur}
        onChange={(e) => field.handleChange(e.target.value)}
      />
      {suggestions && (
        <datalist id={id + "-choices"}>
          {suggestions.map((value) => (
            <option key={value} value={value} />
          ))}
        </datalist>
      )}
      <FieldErrors id={id + "-errors"} errors={errors} />
    </div>
  )
}
