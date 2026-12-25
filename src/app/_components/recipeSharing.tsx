"use client"
import { useState } from "react"
import { api, type RouterOutputs } from "~/trpc/react"
import { useI18n } from "~/i18n/client"
import { FormError } from "./requestState"
import { useHouseholdPath } from "./householdLink"

export default function RecipeSharing({
  recipe,
}: {
  recipe: RouterOutputs["recipes"]["getRecipe"]
}) {
  const { t } = useI18n()
  const path = useHouseholdPath()
  const [draft, setDraft] = useState<string[]>()
  const info = api.recipes.shareSettings.useQuery(
    { id: recipe.id },
    { enabled: !recipe.readOnly && !recipe.archivedAt },
  )
  const save = api.recipes.setShares.useMutation({
    onSuccess: async () => {
      await info.refetch()
      setDraft(undefined)
    },
  })
  const remove = api.recipes.removeShared.useMutation({
    onSuccess: () => window.location.assign(path("/recipes")),
  })
  if (recipe.shared)
    return (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="badge badge-outline">{t("Shared with you")}</span>
        <button
          className="btn btn-ghost btn-sm"
          disabled={remove.isPending}
          onClick={() => {
            if (
              confirm(
                t(
                  "Remove this recipe for everyone in this household? Planned meals will stay.",
                ),
              )
            )
              remove.mutate({ id: recipe.id })
          }}
        >
          {t("Remove from household")}
        </button>
        <FormError error={remove.error} />
      </div>
    )
  if (recipe.isSnapshot)
    return <p className="badge badge-outline">{t("Saved with this meal")}</p>
  if (recipe.archivedAt) return null
  if (info.error) return <FormError error={info.error} />
  if (!info.data || (!info.data.count && !info.data.options.length)) return null
  const canShare = info.data.canShare
  const selected =
    draft ?? info.data.options.filter((g) => g.selected).map((g) => g.id)
  return (
    <details className="bg-base-200 rounded-xl p-3">
      <summary className="cursor-pointer font-semibold">
        {t("Share recipe")} · {info.data.count}
      </summary>
      <p className="my-2 text-sm">
        {t("Planned meals keep a copy even if you stop sharing.")}
      </p>
      {canShare &&
        info.data.options.map((g) => (
          <label className="flex items-center gap-2 py-2" key={g.id}>
            <input
              className="checkbox checkbox-sm"
              type="checkbox"
              checked={selected.includes(g.id)}
              onChange={(e) =>
                setDraft(
                  e.target.checked
                    ? [...selected, g.id]
                    : selected.filter((id) => id !== g.id),
                )
              }
            />
            {g.name}
          </label>
        ))}
      <button
        className="btn btn-primary btn-sm mt-2"
        disabled={save.isPending || (canShare && !draft)}
        onClick={() =>
          save.mutate({
            id: recipe.id,
            groups: canShare ? selected : [],
          })
        }
      >
        {canShare ? t("Save sharing") : t("Revoke all shares")}
      </button>
      <FormError error={save.error} />
    </details>
  )
}
