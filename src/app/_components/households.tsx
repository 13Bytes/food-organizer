"use client"
import { useRouter, usePathname } from "next/navigation"
import { api } from "~/trpc/react"
import { useI18n } from "~/i18n/client"
import Link from "./householdLink"
import { FormError } from "./requestState"

export function HouseholdSwitcher() {
  const { t } = useI18n()
  const { data: me } = api.users.getMe.useQuery()
  const utils = api.useUtils()
  const router = useRouter()
  const path = usePathname()
  api.list.getRecipeChanges.useSubscription(undefined, {
    onData() {
      void utils.recipes.invalidate()
      void utils.users.invalidate()
      if (/\/recipes\/[^/]+$/.test(path) && !path.endsWith("/new"))
        router.refresh()
    },
    onError(error) {
      if (error.data?.code === "FORBIDDEN") window.location.assign("/group")
    },
  })
  if (!me?.groupId) return null
  return (
    <select
      className="select bg-base-200 h-10 max-w-40 min-w-0 truncate text-sm font-medium"
      aria-label={t("Switch household")}
      value={me.groupId}
      onChange={(e) => {
        const id = e.target.value
        const section = path.replace(/^\/h\/[^/]+/, "").split("/")[1]
        const target =
          section &&
          [
            "recipes",
            "ingredients",
            "shopping",
            "calendar",
            "me",
            "group",
          ].includes(section)
            ? section
            : ""
        window.location.assign(
          id === "manage"
            ? "/h/" + me.groupId + "/group"
            : "/h/" + id + "/" + target,
        )
      }}
    >
      {me.memberships.map((m) => (
        <option key={m.groupId} value={m.groupId}>
          {m.group.name}
          {m.groupId === me.defaultGroupId ? " ★" : ""}
        </option>
      ))}
      <option value="manage">{t("Manage households")}</option>
    </select>
  )
}

export function HouseholdSettings() {
  const { t, locale } = useI18n()
  const { data: me } = api.users.getMe.useQuery()
  const change = api.groups.setDefault.useMutation({
    onSuccess: () => window.location.reload(),
  })
  const create = api.groups.upsertGroup.useMutation({
    onSuccess: (g) => window.location.assign("/h/" + g.id + "/group"),
  })
  if (!me) return null
  return (
    <section className="rounded-box border-base-300 bg-base-100 space-y-3 border p-5">
      <h2 className="text-xl font-semibold">{t("My households")}</h2>
      <p>
        {t(
          "New recipes start in your default household. You can choose the current household instead. Existing recipes stay where they are.",
        )}
      </p>
      <div className="flex flex-wrap gap-2">
        {me.memberships.map((m) => (
          <a
            key={m.groupId}
            className={
              "btn " +
              (m.groupId === me.groupId ? "btn-primary" : "btn-outline")
            }
            href={"/h/" + m.groupId + "/group"}
          >
            {m.group.name}
            {m.groupId === me.defaultGroupId ? " ★" : ""}
          </a>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {me.groupId !== me.defaultGroupId && (
          <button
            className="btn btn-outline"
            disabled={change.isPending}
            onClick={() => change.mutate()}
          >
            {t("Make this my default")}
          </button>
        )}
        <Link className="btn btn-outline" href="/group?add=1">
          {t("Join or create household")}
        </Link>
        <button
          className="btn btn-ghost"
          disabled={create.isPending}
          onClick={() =>
            create.mutate({
              name: t("Personal"),
              starterLocale: locale,
              timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            })
          }
        >
          {t("Create personal household")}
        </button>
      </div>
      <FormError error={change.error ?? create.error} />
    </section>
  )
}
