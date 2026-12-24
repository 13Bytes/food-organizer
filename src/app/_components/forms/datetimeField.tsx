import { useStore } from "@tanstack/react-form"
import { useEffect, useId, useState } from "react"
import { useFieldContext } from "~/server/forms/forms"
import { formatDateTimeInput, localDateTimeToInstant } from "~/lib/dates"
import { FieldErrors } from "../requestState"

export default function DateTimeField({
  label = "Date and time",
  timeZone = "Europe/Berlin",
}: {
  label?: string
  placeholder?: string
  timeZone?: string
}) {
  const field = useFieldContext<Date>()
  const id = useId()
  const formatted =
    field.state.value instanceof Date &&
    Number.isFinite(field.state.value.getTime())
      ? formatDateTimeInput(field.state.value, timeZone)
      : ""
  const [text, setText] = useState(formatted)
  const [localError, setLocalError] = useState<string | null>(null)
  const errors = useStore(
    field.store,
    (state) => state.meta.errors as unknown[],
  )
  useEffect(() => {
    if (formatted) {
      setText(formatted)
      setLocalError(null)
    }
  }, [formatted])
  return (
    <div className="my-3">
      <label className="mb-1 block font-medium" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        name={field.name}
        type="datetime-local"
        required
        className="input w-full min-w-0"
        value={text}
        aria-invalid={!!localError || errors.length > 0}
        aria-describedby={id + "-hint " + id + "-errors"}
        onBlur={field.handleBlur}
        onChange={(e) => {
          setText(e.target.value)
          if (!e.target.value) {
            field.handleChange(new Date(NaN))
            setLocalError("Choose a date and time.")
            return
          }
          try {
            field.handleChange(localDateTimeToInstant(e.target.value, timeZone))
            setLocalError(null)
          } catch (error) {
            setLocalError(
              error instanceof Error ? error.message : "Choose a valid time.",
            )
            field.handleChange(new Date(NaN))
          }
        }}
      />
      <p id={id + "-hint"} className="text-base-content/75 mt-1 text-sm">
        Household time: {timeZone}
      </p>
      <FieldErrors
        id={id + "-errors"}
        errors={localError ? [localError] : errors}
      />
    </div>
  )
}
