"use client"
import { useState, useRef } from "react"
import { api } from "~/trpc/react"

export default function CategoryManager() {
  const inputRef = useRef<HTMLInputElement>(null)
  const categories = api.categories.getAll.useQuery()
  const create = api.categories.addCategory.useMutation()
  const update = api.categories.updateCategory.useMutation()
  const remove = api.categories.deleteCategory.useMutation()
  const utils = api.useUtils()
  const [id, setId] = useState<string>()
  const [name, setName] = useState("")
  const [error, setError] = useState<string>()
  const [status, setStatus] = useState<string>()
  const [confirmDelete, setConfirmDelete] = useState<string>()
  const busy = create.isPending || update.isPending || remove.isPending
  const invalidate = () =>
    Promise.all([
      utils.categories.invalidate(),
      utils.foodItems.invalidate(),
      utils.list.invalidate(),
    ])
  return (
    <details className="border-base-300 border-t pt-3">
      <summary className="focus-visible:outline-primary cursor-pointer text-sm font-medium focus-visible:outline-2">
        Manage categories
      </summary>
      <p className="my-3 text-sm">
        Deleting a category keeps its ingredients and shopping items, and moves
        them to Uncategorized.
      </p>
      {error && (
        <p role="alert" className="alert alert-error mb-3">
          {error}
        </p>
      )}
      {status && (
        <p role="status" className="mb-3 text-sm">
          {status}
        </p>
      )}
      <form
        className="mb-4 flex flex-wrap items-end gap-2"
        onSubmit={async (event) => {
          event.preventDefault()
          setError(undefined)
          setStatus(undefined)
          try {
            if (id) await update.mutateAsync({ id, name })
            else await create.mutateAsync({ name })
            await invalidate()
            setName("")
            setId(undefined)
            setStatus("Category saved.")
          } catch (cause) {
            setError(
              cause instanceof Error
                ? cause.message
                : "Could not save the category.",
            )
          }
        }}
      >
        <label className="flex min-w-0 flex-auto flex-col gap-1 text-sm">
          {id ? "Rename category" : "New category"}
          <input
            className="input w-full"
            ref={inputRef}
            required
            maxLength={191}
            value={name}
            onChange={(event) => setName(event.target.value)}
            disabled={busy}
          />
        </label>
        <button className="btn btn-primary" disabled={busy || !name.trim()}>
          {id ? "Save name" : "Add category"}
        </button>
        {id && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setId(undefined)
              setName("")
            }}
          >
            Cancel
          </button>
        )}
      </form>
      <ul className="divide-base-300 divide-y">
        {categories.data?.map((category) => (
          <li
            key={category.id}
            className="flex flex-wrap items-center gap-2 py-2"
          >
            <span className="min-w-0 flex-1 break-words">{category.name}</span>
            <button
              className="btn btn-sm btn-ghost"
              disabled={busy}
              aria-label={`Rename ${category.name}`}
              onClick={() => {
                inputRef.current?.focus()
                setId(category.id)
                setName(category.name)
                setConfirmDelete(undefined)
              }}
            >
              Rename
            </button>
            <button
              className="btn btn-sm btn-outline"
              disabled={busy}
              aria-label={`Delete ${category.name}`}
              onClick={() => setConfirmDelete(category.id)}
            >
              Delete
            </button>
            {confirmDelete === category.id && (
              <div className="bg-base-200 flex w-full flex-wrap items-center gap-2 rounded p-2 [overflow-wrap:anywhere]">
                <span className="text-sm">
                  Remove “{category.name}”? Its items will be kept.
                </span>
                <button
                  className="btn btn-sm btn-error"
                  disabled={busy}
                  onClick={async () => {
                    setError(undefined)
                    try {
                      await remove.mutateAsync({ categoryId: category.id })
                      await invalidate()
                      setConfirmDelete(undefined)
                      if (id === category.id) {
                        setId(undefined)
                        setName("")
                      }
                      setStatus(
                        "Category removed. Its items are now Uncategorized.",
                      )
                    } catch (cause) {
                      setError(
                        cause instanceof Error
                          ? cause.message
                          : "Could not delete the category.",
                      )
                    }
                  }}
                >
                  Remove category
                </button>
                <button
                  className="btn btn-sm btn-ghost"
                  onClick={() => setConfirmDelete(undefined)}
                >
                  Keep category
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </details>
  )
}
