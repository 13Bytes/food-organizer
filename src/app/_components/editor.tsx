"use client"

import type EditorJS from "@editorjs/editorjs"
import type { EditorConfig, OutputData } from "@editorjs/editorjs"
import type { Updater } from "@tanstack/react-form"
import { upload } from "@vercel/blob/client"
import { useEffect, useRef, useState } from "react"
import { parseInstructions } from "~/types/instructions"

export default function Editor({
  onChange,
  value,
  readonly = false,
  labelledBy,
  describedBy,
  onBlur,
}: {
  onChange?: (updater: Updater<string>) => void
  value: string | undefined
  readonly?: boolean
  labelledBy?: string
  describedBy?: string

  onBlur?: () => void
}) {
  const holder = useRef<HTMLDivElement>(null)
  const instance = useRef<EditorJS | null>(null)
  const currentValue = useRef(value)
  const callback = useRef(onChange)
  const lastEmitted = useRef<string | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [retry, setRetry] = useState(0)
  const hasValue = value !== undefined
  currentValue.current = value
  callback.current = onChange

  useEffect(() => {
    if (!hasValue || !holder.current) return
    let disposed = false
    let editor: EditorJS | undefined
    setLoading(true)
    setError(null)
    async function initialize() {
      const [core, header, list, image, sanitizer] = await Promise.all([
        import("@editorjs/editorjs"),
        import("@editorjs/header"),
        import("@editorjs/list"),
        import("@editorjs/image"),
        import("~/lib/sanitize-instructions"),
      ])
      if (disposed || !holder.current) return
      const parsed = sanitizer.prepareInstructions(currentValue.current ?? "")
      if (!parsed)
        throw new Error(
          "These instructions are damaged or use an unsupported format. Your saved recipe has not been changed.",
        )
      const tools = {
        header: header.default,
        list: list.default,
        image: {
          class: image.default,
          config: {
            uploader: {
              async uploadByFile(file: File) {
                if (
                  !/^image\/(jpeg|png|webp)$/.test(file.type) ||
                  file.size > 5 * 1024 * 1024
                )
                  throw new Error(
                    "Choose a JPEG, PNG, or WebP image smaller than 5 MB.",
                  )
                const blob = await upload(file.name, file, {
                  access: "public",
                  handleUploadUrl: "/api/images/upload",
                })
                return { success: 1, file: { url: blob.url } }
              },
            },
          },
        },
      } as EditorConfig["tools"]
      editor = new core.default({
        holder: holder.current,
        data: parsed as OutputData,
        tools,
        readOnly: readonly,
        onChange: (api) => {
          void (async () => {
            try {
              const safeOutput = sanitizer.prepareInstructions(
                JSON.stringify(await api.saver.save()),
              )
              if (!safeOutput)
                throw new Error("Unsupported instruction content.")
              const output = JSON.stringify(safeOutput)
              if (disposed) return
              lastEmitted.current = output
              callback.current?.(output)
              setError(null)
            } catch {
              if (!disposed)
                setError(
                  "Instructions could not be updated. Please try again before saving.",
                )
            }
          })()
        },
      })
      instance.current = editor
      await editor.isReady
      if (!disposed) setLoading(false)
    }
    void initialize().catch((cause: unknown) => {
      if (!disposed) {
        setError(
          cause instanceof Error ? cause.message : "The editor could not load.",
        )
        setLoading(false)
      }
    })
    return () => {
      disposed = true
      instance.current = null
      if (editor)
        void editor.isReady.then(() => editor?.destroy()).catch(() => undefined)
    }
  }, [hasValue, readonly, retry])

  useEffect(() => {
    const editor = instance.current
    if (!editor || value === undefined || value === lastEmitted.current) return
    let cancelled = false
    void Promise.all([editor.isReady, import("~/lib/sanitize-instructions")])
      .then(async ([, sanitizer]) => {
        if (
          cancelled ||
          instance.current !== editor ||
          currentValue.current !== value
        )
          return
        const parsed = sanitizer.prepareInstructions(value)
        if (!parsed) {
          setError(
            "These instructions could not be read. The saved recipe has not been changed.",
          )
          return
        }
        await editor.render(parsed as OutputData)
      })
      .catch(() => {
        if (!cancelled)
          setError("Instructions could not be loaded. Please retry.")
      })
    return () => {
      cancelled = true
    }
  }, [value])

  return (
    <div className="my-4">
      {loading && <p role="status">Loading instructions editor…</p>}
      {error && (
        <div role="alert" className="alert alert-error mb-3 flex flex-wrap">
          <p>{error}</p>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setRetry((n) => n + 1)}
          >
            Retry editor
          </button>
          {!readonly && !parseInstructions(value ?? "") && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                callback.current?.(JSON.stringify({ blocks: [] }))
                currentValue.current = JSON.stringify({ blocks: [] })
                setRetry((n) => n + 1)
              }}
            >
              Replace damaged instructions
            </button>
          )}
        </div>
      )}
      <div
        ref={holder}
        role="group"
        aria-label={labelledBy ? undefined : "Recipe instructions editor"}
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        onBlur={onBlur}
        className="prose border-base-300 text-base-content min-h-32 max-w-none rounded-lg border p-3"
      />
      {!readonly && (
        <p className="text-base-content/75 text-sm">
          Images use public links. Avoid uploading personal information.
        </p>
      )}
    </div>
  )
}
