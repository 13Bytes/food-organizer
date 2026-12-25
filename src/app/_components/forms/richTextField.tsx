"use client"
import { useI18n } from "~/i18n/client"
import { useStore } from "@tanstack/react-form"
import { type Ref, useId } from "react"
import { useFieldContext } from "~/server/forms/forms"
import Editor, { type EditorHandle } from "../editor"
import { FieldErrors } from "../requestState"

export default function RichTextField({
  label,
  readonly,
  editorRef,
}: {
  label?: string
  readonly?: boolean
  editorRef?: Ref<EditorHandle>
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
      <p id={`${id}-label`} className="mb-1 font-medium">
        {label ?? t("Recipe instructions")}
      </p>
      <Editor
        editorRef={editorRef}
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
