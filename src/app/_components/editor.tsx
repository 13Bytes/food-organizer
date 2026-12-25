"use client"
import { useI18n } from "~/i18n/client"

import { InstructionToolbar, UnderlineTool } from "./instructionToolbar"
import RecipeInstructions from "./recipeInstructions"
import type EditorJS from "@editorjs/editorjs"
import type { EditorConfig, BlockToolConstructable } from "@editorjs/editorjs"
import type { Updater } from "@tanstack/react-form"
import { upload } from "@vercel/blob/client"
import {
  type Ref,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react"
import { parseInstructions } from "~/types/instructions"

export interface EditorHandle {
  read: () => Promise<string>
}

async function readInstructions(
  editor: EditorJS,
  t: ReturnType<typeof useI18n>["t"],
) {
  const { prepareInstructions } = await import("~/lib/sanitize-instructions")
  const safe = prepareInstructions(JSON.stringify(await editor.save()))
  if (!safe)
    throw new Error(t("Check your instructions before saving the recipe."))
  return JSON.stringify(safe)
}

export default function Editor({
  editorRef,
  onChange,
  value,
  readonly = false,
  labelledBy,
  describedBy,
  onBlur,
}: {
  editorRef?: Ref<EditorHandle>
  onChange?: (updater: Updater<string>) => void
  value: string | undefined
  readonly?: boolean
  labelledBy?: string
  describedBy?: string

  onBlur?: () => void
}) {
  const { locale, t } = useI18n()

  const holder = useRef<HTMLDivElement>(null)
  const instance = useRef<EditorJS | null>(null)
  const currentValue = useRef(value)
  const callback = useRef(onChange)
  const lastEmitted = useRef<string | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [preview, setPreview] = useState<string>()
  const [loading, setLoading] = useState(true)
  const [retry, setRetry] = useState(0)
  const hasValue = value !== undefined
  const uploads = useRef(0)
  currentValue.current = value
  callback.current = onChange

  const uploadByFile = useCallback(
    async (file: File) => {
      if (
        !/^image\/(jpeg|png|webp)$/.test(file.type) ||
        file.size > 5 * 1024 * 1024
      )
        throw new Error(t("Choose a JPEG, PNG, or WebP image up to 5 MB."))
      uploads.current++
      try {
        const blob = await upload(file.name, file, {
          access: "public",
          handleUploadUrl: "/api/images/upload",
        })
        return { success: 1, file: { url: blob.url } }
      } catch {
        throw new Error(t("Could not upload the photo. Please try again."))
      } finally {
        uploads.current--
      }
    },
    [t],
  )

  // EditorJS batches changes. Read the current blocks when Save is pressed,
  // even when a final keystroke has not yet reached the form.
  useImperativeHandle(
    editorRef,
    () => ({
      async read() {
        const editor = instance.current
        if (!editor) return currentValue.current ?? ""
        await editor.isReady
        if (uploads.current > 0)
          throw new Error(
            t("Wait for image uploads to finish, then save again."),
          )
        return readInstructions(editor, t)
      },
    }),
    [t],
  )

  useEffect(() => {
    if (!hasValue || !holder.current) return
    let disposed = false
    let revision = 0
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
          t(
            "These instructions are damaged or use an unsupported format. Your saved recipe has not been changed.",
          ),
        )
      const tools = {
        underline: UnderlineTool,
        // The header package still declares the previous renderSettings type.
        header: {
          class: header.default as unknown as BlockToolConstructable,
          inlineToolbar: true,
        },
        list: { class: list.default, inlineToolbar: true },
        image: {
          class: image.default,
          config: {
            uploader: {
              uploadByFile,
            },
          },
        },
      } as EditorConfig["tools"]
      editor = new core.default({
        holder: holder.current,
        data: parsed,
        tools,
        i18n:
          locale === "de"
            ? {
                messages: {
                  ui: {
                    blockTunes: {
                      toggler: {
                        "Click to tune": "Block bearbeiten",
                        "or drag to move": "oder zum Verschieben ziehen",
                      },
                    },
                    inlineToolbar: {
                      converter: { "Convert to": "Umwandeln in" },
                    },
                    toolbar: { toolbox: { Add: "Hinzufügen" } },
                    popover: {
                      Filter: "Filtern",
                      "Nothing found": "Nichts gefunden",
                    },
                  },
                  toolNames: {
                    Text: "Text",
                    Heading: "Überschrift",
                    List: "Liste",
                    Image: "Bild",
                    Bold: "Fett",
                    Italic: "Kursiv",
                    Link: "Link",
                    Underline: "Unterstreichen",
                    "Unordered List": "Aufzählung",
                    "Ordered List": "Nummerierte Liste",
                    Checklist: "Checkliste",
                  },
                  blockTunes: {
                    delete: {
                      Delete: "Löschen",
                      "Click to delete": "Zum Löschen klicken",
                    },
                    moveUp: { "Move up": "Nach oben" },
                    moveDown: { "Move down": "Nach unten" },
                  },
                  tools: {
                    image: {
                      Caption: "Bildunterschrift",
                      "Select an Image": "Bild auswählen",
                      "With border": "Mit Rahmen",
                      "Stretch image": "Bild strecken",
                      "With background": "Mit Hintergrund",
                    },
                    link: { "Add a link": "Link hinzufügen" },
                  },
                },
              }
            : undefined,
        inlineToolbar: true,
        readOnly: readonly,
        minHeight: 110,
        placeholder: t("Write your first step…"),
        onChange: () => {
          const change = ++revision
          void (async () => {
            try {
              if (!editor) return
              const output = await readInstructions(editor, t)
              if (disposed || change !== revision) return
              lastEmitted.current = output
              callback.current?.(output)
              setError(null)
            } catch {
              if (!disposed && change === revision)
                setError(
                  t(
                    "Instructions could not be updated. Please try again before saving.",
                  ),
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
          cause instanceof Error
            ? t.error(cause.message)
            : t("The editor could not load."),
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
  }, [hasValue, readonly, retry, uploadByFile, t, locale])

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
            t(
              "These instructions could not be read. The saved recipe has not been changed.",
            ),
          )
          return
        }
        await editor.render(parsed)
      })
      .catch(() => {
        if (!cancelled)
          setError(t("Instructions could not be loaded. Please retry."))
      })
    return () => {
      cancelled = true
    }
  }, [value, t])

  return (
    <div className="my-4">
      {loading && <p role="status">{t("Loading instructions editor…")}</p>}
      {error && (
        <div role="alert" className="alert alert-error mb-3 flex flex-wrap">
          <p>{error}</p>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setRetry((n) => n + 1)}
          >
            {t("Retry editor")}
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
              {t("Replace damaged instructions")}
            </button>
          )}
        </div>
      )}
      <div className="border-base-300 bg-base-100 rounded-xl border">
        {!readonly && !loading && instance.current && (
          <InstructionToolbar
            editor={instance.current}
            holder={holder}
            uploadByFile={uploadByFile}
            preview={preview !== undefined}
            togglePreview={() => {
              if (preview !== undefined) {
                setPreview(undefined)
                return
              }
              if (instance.current)
                void readInstructions(instance.current, t)
                  .then(setPreview)
                  .catch(() =>
                    setError(t("Could not preview instructions. Try again.")),
                  )
            }}
          />
        )}
        {preview !== undefined && (
          <div className="p-5">
            <RecipeInstructions value={preview} />
          </div>
        )}
        <div
          hidden={preview !== undefined}
          ref={holder}
          role="group"
          aria-label={labelledBy ? undefined : t("Recipe instructions editor")}
          aria-labelledby={labelledBy}
          aria-describedby={describedBy}
          onBlur={onBlur}
          className="recipe-editor recipe-copy min-h-32 px-4 py-3 min-[651px]:pl-20"
        />
      </div>
      {!readonly && preview === undefined && (
        <p className="text-base-content/75 mt-2 text-sm">
          {t(
            "Select text to format it. Choose Photo to add a picture after the current block. Uploaded photos are public.",
          )}
        </p>
      )}
    </div>
  )
}
