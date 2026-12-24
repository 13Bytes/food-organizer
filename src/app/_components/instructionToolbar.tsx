"use client"
import type EditorJS from "@editorjs/editorjs"
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Heading2,
  Heading3,
  Pilcrow,
  ListOrdered,
  List,
  ListChecks,
  RemoveFormatting,
  Eye,
  Pencil,
  Link2,
  Unlink,
} from "lucide-react"
import { type RefObject, useRef, useState, useEffect } from "react"

// EditorJS collects its save-time allowlist from the enabled inline tools.
export class UnderlineTool {
  static isInline = true
  static title = "Underline"
  static sanitize = {
    u: {},
    strike: {},
    s: {},
    del: {},
    strong: {},
    em: {},
    mark: {},
    sub: {},
    sup: {},
    code: {},
  }
  render() {
    return {
      icon: "<u>U</u>",
      name: "underline",
      isActive: () => document.queryCommandState("underline"),
      onActivate: () => document.execCommand("underline"),
    }
  }
}

const inline = [
  ["bold", "Bold", Bold],
  ["italic", "Italic", Italic],
  ["underline", "Underline", Underline],
  ["strikeThrough", "Strikethrough", Strikethrough],
  ["removeFormat", "Clear formatting", RemoveFormatting],
  ["createLink", "Add link", Link2],
  ["unlink", "Remove link", Unlink],
] as const
const blocks = [
  ["paragraph", "Normal text", Pilcrow],
  ["header", "Heading", Heading2],
  ["subheading", "Subheading", Heading3],
  ["unordered", "Bulleted list", List],
  ["ordered", "Numbered steps", ListOrdered],
  ["checklist", "Checklist", ListChecks],
] as const

export function InstructionToolbar({
  editor,
  holder,
  preview,
  togglePreview,
}: {
  editor: EditorJS
  holder: RefObject<HTMLDivElement | null>
  preview: boolean
  togglePreview: () => void
}) {
  const range = useRef<Range | null>(null)
  const [message, setMessage] = useState("")
  const [link, setLink] = useState<string | null>(null)
  const [active, setActive] = useState<string[]>([])
  useEffect(() => {
    const remember = () => {
      const selection = window.getSelection()
      if (
        !selection?.rangeCount ||
        !holder.current?.contains(selection.anchorNode) ||
        !holder.current.contains(selection.focusNode)
      )
        return
      range.current = selection.getRangeAt(0).cloneRange()
      setActive(
        inline
          .slice(0, 4)
          .filter(([command]) => document.queryCommandState(command))
          .map(([command]) => command),
      )
    }
    document.addEventListener("selectionchange", remember)
    return () => document.removeEventListener("selectionchange", remember)
  }, [holder])
  function restore() {
    const selection = window.getSelection()
    if (
      range.current &&
      selection &&
      holder.current?.contains(range.current.startContainer)
    ) {
      selection.removeAllRanges()
      selection.addRange(range.current)
    } else editor.caret.setToLastBlock("end")
  }
  function applyLink() {
    if (link === null) return
    if (!/^https?:\/\//i.test(link.trim()) || !URL.canParse(link.trim())) {
      setMessage("Use a full address starting with https:// or http://.")
      return
    }
    restore()
    document.execCommand("createLink", false, link.trim())
    setLink(null)
    setMessage("")
  }
  function format(command: string) {
    setMessage("")
    restore()
    if (command === "createLink") {
      if (!window.getSelection()?.toString()) {
        setMessage("Select the words you want to link first.")
        return
      }
      setLink("")
      return
    }
    // Native editing commands preserve the contenteditable undo stack.
    document.execCommand(command)
  }
  async function block(kind: string) {
    setMessage("")
    restore()
    const node = window.getSelection()?.anchorNode
    const element = node instanceof HTMLElement ? node : node?.parentElement
    const current = element
      ? editor.blocks.getBlockByElement(element)
      : undefined
    const index = current ? editor.blocks.getBlockIndex(current.id) : -1
    const type =
      kind === "subheading"
        ? "header"
        : kind === "paragraph" || kind === "header"
          ? kind
          : "list"
    const data =
      type === "header"
        ? { level: kind === "header" ? 2 : 3 }
        : type === "list"
          ? { style: kind }
          : {}
    try {
      if (
        !current ||
        current.name === "image" ||
        (current.name === "list" && type !== "list")
      ) {
        editor.blocks.insert(
          type,
          data,
          undefined,
          index < 0 ? undefined : index + 1,
          true,
        )
        return
      }
      // EditorJS converts via plain text for some tools. Keep the sanitized
      // inline markup when switching a paragraph or heading to another format.
      if (
        current.name !== type &&
        (current.name === "paragraph" || current.name === "header")
      ) {
        const content = current.holder.querySelector("[contenteditable=true]")
        if (content) {
          const { safeRichText } = await import("~/lib/safe-rich-text")
          const text = safeRichText(content.innerHTML)
          Object.assign(
            data,
            type === "list"
              ? { items: [{ content: text, items: [], meta: {} }] }
              : { text },
          )
        }
      }
      const changed =
        current.name === type
          ? await editor.blocks.update(current.id, data)
          : await editor.blocks.convert(current.id, type, data)
      editor.caret.setToBlock(changed, "end")
    } catch {
      setMessage("Choose a line of text to format.")
    }
  }
  return (
    <div className="border-base-300 bg-base-200 sticky top-0 z-10 rounded-t-xl border-b p-2">
      <div
        role="group"
        aria-label="Format instructions"
        className="flex flex-wrap items-center gap-1"
      >
        {!preview && (
          <>
            {inline.map(([command, label, Icon], i) => (
              <button
                type="button"
                className="btn btn-sm btn-square btn-ghost aria-pressed:bg-primary aria-pressed:text-primary-content pointer-coarse:w-10"
                key={command}
                title={label}
                aria-label={label}
                aria-pressed={i < 4 ? active.includes(command) : undefined}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => format(command)}
              >
                <Icon size={17} />
              </button>
            ))}
            <span
              aria-hidden
              className="bg-base-300 mx-1 hidden h-5 w-px sm:block"
            />
            {blocks.map(([kind, label, Icon]) => (
              <button
                type="button"
                className="btn btn-sm btn-ghost gap-1 px-2"
                key={kind}
                aria-label={label}
                title={label}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => void block(kind)}
              >
                <Icon size={17} />
                {kind === "header"
                  ? "Heading"
                  : kind === "ordered"
                    ? "Steps"
                    : kind === "checklist"
                      ? "Checklist"
                      : null}
              </button>
            ))}
          </>
        )}
        <button
          type="button"
          className="btn btn-sm btn-outline ml-auto"
          onClick={() => {
            setMessage("")
            setLink(null)
            togglePreview()
          }}
        >
          {preview ? (
            <>
              <Pencil size={15} />
              Edit
            </>
          ) : (
            <>
              <Eye size={15} />
              Preview
            </>
          )}
        </button>
      </div>
      {link !== null && (
        <div className="mt-2 flex flex-wrap gap-2">
          <input
            autoFocus
            aria-label="Link address"
            className="input min-w-0 flex-1"
            placeholder="https://…"
            value={link}
            onChange={(event) => setLink(event.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault()
                applyLink()
              }
            }}
          />
          <button type="button" className="btn btn-primary" onClick={applyLink}>
            Apply
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setLink(null)
              setMessage("")
              restore()
            }}
          >
            Cancel
          </button>
        </div>
      )}
      {message && (
        <p role="status" className="mt-2 text-sm">
          {message}
        </p>
      )}
    </div>
  )
}
