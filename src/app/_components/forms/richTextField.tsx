"use client"
import { useStore } from "@tanstack/react-form"
import { useId } from "react"
import { useFieldContext } from "~/server/forms/forms"
import Editor from "../editor"
import { FieldErrors } from "../requestState"

export default function RichTextField({
  label,
  readonly,
}: {
  label?: string
  readonly?: boolean
}) {
  const field = useFieldContext<string>()
  const id = useId()
  const errors = useStore(
    field.store,
    (state) => state.meta.errors as unknown[],
  )
  return (
    <div className="my-3">
      <p id={`${id}-label`} className="mb-1 font-medium">
        {label ?? "Recipe instructions"}
      </p>
      <Editor
        onChange={field.handleChange}
        onBlur={field.handleBlur}
        value={field.state.value}
        readonly={readonly}
        labelledBy={`${id}-label`}
        describedBy={errors.length ? `${id}-errors` : undefined}
      />
      <FieldErrors id={`${id}-errors`} errors={errors} />
    </div>
  )
}
