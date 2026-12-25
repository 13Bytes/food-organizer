"use client"
import { useI18n } from "~/i18n/client"
import { Search, X } from "lucide-react"
import { useRef } from "react"

export default function SearchBar({
  searchString,
  setSearchString,
  label,
  placeholder = label,
}: {
  searchString: string
  setSearchString: (value: string) => void
  label?: string
  placeholder?: string
}) {
  const { t } = useI18n()

  const input = useRef<HTMLInputElement>(null)
  return (
    <div className="input bg-base-100 flex h-12 w-full min-w-0 items-center gap-2 rounded-xl">
      <Search
        className="text-base-content/60 size-5 shrink-0"
        aria-hidden="true"
      />
      <input
        ref={input}
        type="search"
        className="min-w-0 grow [&::-webkit-search-cancel-button]:hidden"
        aria-label={label ?? t("Search")}
        placeholder={placeholder ?? t("Search")}
        value={searchString}
        onChange={(event) => setSearchString(event.target.value)}
      />
      {searchString && (
        <button
          type="button"
          className="btn btn-ghost btn-circle btn-sm"
          aria-label={t("Clear search")}
          onClick={() => {
            setSearchString("")
            input.current?.focus()
          }}
        >
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
