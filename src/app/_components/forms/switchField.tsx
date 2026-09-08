import { useStore } from "@tanstack/react-form"
import { useId, type ComponentProps } from "react"
import { useFieldContext } from "~/server/forms/forms"
import { FieldErrors } from "../requestState"

export default function SwitchField({
  label,
  className = "",
}: {
  label?: string
  className?: ComponentProps<"div">["className"]
}) {
  const field = useFieldContext<boolean>()
  const id = useId()
  const errors = useStore(
    field.store,
    (state) => state.meta.errors as unknown[],
  )
  return (
    <div className={`my-3 ${className}`}>
      <label htmlFor={id} className="flex items-center gap-3">
        <input
          id={id}
          name={field.name}
          type="checkbox"
          role="switch"
          className="toggle toggle-primary"
          checked={field.state.value}
          aria-invalid={errors.length > 0}
          aria-describedby={errors.length ? `${id}-errors` : undefined}
          onBlur={field.handleBlur}
          onChange={(event) => field.handleChange(event.target.checked)}
        />
        <span>{label ?? field.name}</span>
      </label>
      <FieldErrors id={`${id}-errors`} errors={errors} />
    </div>
  )
}
