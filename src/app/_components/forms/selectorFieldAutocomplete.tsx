"use client"
import { useI18n } from "~/i18n/client"
import { useStore } from "@tanstack/react-form"
import { Check, ChevronsUpDown } from "lucide-react"
import { useId, useState } from "react"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "~/app/_components/chadcn/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "~/app/_components/chadcn/popoverDialog"
import { useFieldContext } from "~/server/forms/forms"
import { FieldErrors, FormError } from "../requestState"

export default function SelectorFieldAutocomplete({
  label,
  options = [],
  createNewItem,
  defaultSelectionText: selectionText,
}: {
  label?: string
  placeholder?: string
  options?: { id: string; label: string }[]
  createNewItem?: (name: string) => Promise<{ id: string; label: string }>
  showOptions?: "never" | "always" | "auto"
  defaultSelectionText?: string
}) {
  const { t } = useI18n()

  const defaultSelectionText = selectionText ?? t("Select an option")
  const field = useFieldContext<string | null>()
  const id = useId()
  const errors = useStore(
    field.store,
    (state) => state.meta.errors as unknown[],
  )
  const [container, setContainer] = useState<HTMLDialogElement | null>(null)
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [created, setCreated] = useState<{ id: string; label: string } | null>(
    null,
  )
  const allOptions =
    created && !options.some((o) => o.id === created.id)
      ? [...options, created]
      : options
  const selected = allOptions.find(
    (option) => option.id === field.state.value,
  )?.label
  return (
    <div className="my-3 min-w-0">
      <label htmlFor={id} className="mb-1 block font-medium">
        {label ?? defaultSelectionText}
      </label>
      <Popover
        open={open}
        onOpenChange={(value) => {
          if (value)
            setContainer(document.getElementById(id)?.closest("dialog") ?? null)
          setOpen(value)
          setSearch("")
          setError(null)
          if (!value) field.handleBlur()
        }}
      >
        <PopoverTrigger asChild>
          <button
            id={id}
            type="button"
            role="combobox"
            aria-expanded={open}
            aria-controls={id + "-options"}
            aria-invalid={errors.length > 0}
            aria-describedby={errors.length ? id + "-errors" : undefined}
            className="input flex w-full min-w-0 cursor-pointer items-center justify-between text-left font-normal"
          >
            <span className="min-w-0 truncate">
              {selected ?? defaultSelectionText}
            </span>
            <ChevronsUpDown className="size-4 shrink-0" aria-hidden="true" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          container={container}
          collisionPadding={12}
          sideOffset={7}
          className="flex max-h-[var(--radix-popover-content-available-height)] w-[var(--radix-popover-trigger-width)] min-w-[min(16rem,calc(100vw-4rem))] flex-col overflow-y-auto rounded-xl p-0"
        >
          <Command
            filter={(_value, query, keywords = []) =>
              keywords.join(" ").toLowerCase().includes(query.toLowerCase())
                ? 1
                : 0
            }
          >
            <CommandInput
              aria-label={t("Search {name}", { name: label ?? t("options") })}
              placeholder={t("Search…")}
              onValueChange={setSearch}
            />
            <CommandList id={id + "-options"}>
              <CommandEmpty>{t("No matching options.")}</CommandEmpty>
              <CommandGroup>
                {allOptions.map((option) => (
                  <CommandItem
                    key={option.id}
                    disabled={pending}
                    value={option.id}
                    keywords={[option.label]}
                    onSelect={() => {
                      field.handleChange(option.id)
                      setOpen(false)
                    }}
                  >
                    {option.label}
                    {field.state.value === option.id && (
                      <Check className="ml-auto size-4" aria-hidden="true" />
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
          {createNewItem &&
            search.trim() &&
            !allOptions.some(
              (o) => o.label.toLowerCase() === search.trim().toLowerCase(),
            ) && (
              <button
                type="button"
                className="btn btn-ghost h-auto w-full shrink-0 justify-start py-2 wrap-anywhere"
                disabled={pending}
                onClick={() => {
                  setPending(true)
                  setError(null)
                  void createNewItem(search.trim())
                    .then((option) => {
                      setCreated(option)
                      field.handleChange(option.id)
                      setOpen(false)
                    })
                    .catch((cause: unknown) => setError(cause))
                    .finally(() => setPending(false))
                }}
              >
                {pending
                  ? t("Creating…")
                  : t("Create “{name}”", { name: search.trim() })}
              </button>
            )}
          {createNewItem && field.state.value && (
            <button
              type="button"
              className="btn btn-ghost w-full"
              disabled={pending}
              onClick={() => {
                field.handleChange(null)
                setOpen(false)
              }}
            >
              {t("No category")}
            </button>
          )}
          <FormError error={error} />
        </PopoverContent>
      </Popover>
      <FieldErrors id={id + "-errors"} errors={errors} />
    </div>
  )
}
