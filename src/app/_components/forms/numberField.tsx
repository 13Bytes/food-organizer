"use client"
import { useI18n } from "~/i18n/client"
import { useStore } from "@tanstack/react-form"
import { useId } from "react"
import { useFieldContext } from "~/server/forms/forms"
import { FieldErrors } from "../requestState"

export default function NumberField({
  label,
  min,
  max,
  step,
}: {
  label?: string
  min?: number
  max?: number
  step?: number
}) {
  const { t } = useI18n()

  const field = useFieldContext<number>()
  const id = useId()
  const errors = useStore(
    field.store,
    (state) => state.meta.errors as unknown[],
  )
  return (
    <div className="my-3">
      <label className="mb-1 block font-medium" htmlFor={id}>
        {label ?? t("Quantity")}
      </label>
      <input
        id={id}
        name={field.name}
        type="number"
        inputMode="decimal"
        className="input w-full"
        min={min}
        max={max}
        step={step ?? 1}
        value={Number.isFinite(field.state.value) ? field.state.value : ""}
        aria-invalid={errors.length > 0}
        aria-describedby={errors.length ? id + "-errors" : undefined}
        onBlur={field.handleBlur}
        onChange={(e) => field.handleChange(e.target.valueAsNumber)}
      />
      <FieldErrors id={id + "-errors"} errors={errors} />
    </div>
  )
}
