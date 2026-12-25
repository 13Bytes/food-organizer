import { useI18n } from "~/i18n/client"
import { useStore } from "@tanstack/react-form"
import { useId } from "react"
import { useFieldContext } from "~/server/forms/forms"
import { FieldErrors } from "../requestState"

export default function SelectorField({
  label,
  defaultSelectionText,
  options,
}: {
  label?: string
  defaultSelectionText?: string
  options?: { id: string; label: string }[]
}) {
  const { t } = useI18n()
  const field = useFieldContext<string>()
  const id = useId()
  const errors = useStore(
    field.store,
    (state) => state.meta.errors as unknown[],
  )
  return (
    <div className="my-3">
      <label htmlFor={id} className="mb-1 block font-medium">
        {label ?? defaultSelectionText ?? t("Select an option")}
      </label>
      <select
        id={id}
        className="select w-full"
        value={field.state.value}
        onBlur={field.handleBlur}
        onChange={(e) => field.handleChange(e.target.value)}
        aria-invalid={errors.length > 0}
        aria-describedby={errors.length ? id + "-errors" : undefined}
      >
        <option disabled value="fallback">
          {defaultSelectionText ?? t("Select an option")}
        </option>
        {options?.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
      <FieldErrors id={id + "-errors"} errors={errors} />
    </div>
  )
}
