"use client"
import { useI18n } from "~/i18n/client"

import Link from "~/app/_components/householdLink"
import { useEffect, useState } from "react"
import { useAppForm } from "~/server/forms/forms"
import { api } from "~/trpc/react"
import type { zIdType } from "~/types/generalZod"
import { zUpsertGroup, type zUpsertGroupType } from "~/types/validators"
import LoadingIndicator from "./loadingIndicator"
import { FormError, RequestError } from "./requestState"
import { useMembershipTransition } from "./membershipTransition"

export default function GroupForm({ groupId }: { groupId?: zIdType }) {
  const [localZone, setLocalZone] = useState<string>()
  useEffect(() => {
    setLocalZone(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC")
  }, [])
  const group = api.groups.get.useQuery(groupId!, { enabled: !!groupId })
  if (!localZone || (groupId && group.isLoading)) return <LoadingIndicator />
  if (groupId && group.error)
    return <RequestError error={group.error} retry={group.refetch} />
  return (
    <GroupEditor
      key={groupId ?? "new"}
      initialValues={{
        id: groupId,
        name: group.data?.name ?? "",
        description: group.data?.description ?? "",
        timeZone: group.data?.timeZone ?? localZone,
      }}
    />
  )
}

function GroupEditor({ initialValues }: { initialValues: zUpsertGroupType }) {
  const { locale, t } = useI18n()

  const [zones] = useState(() => [
    "UTC",
    ...(Intl.supportedValuesOf?.("timeZone") ?? []),
  ])
  const update = api.groups.upsertGroup.useMutation()
  const leave = api.groups.leaveGroup.useMutation()
  const transition = useMembershipTransition()
  const [error, setError] = useState<unknown>()
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const hasId = !!initialValues.id
  const form = useAppForm({
    defaultValues: initialValues,
    validators: { onChange: zUpsertGroup },
    onSubmit: async ({ value }) => {
      setError(undefined)
      try {
        const result = await update.mutateAsync(
          hasId ? value : { ...value, starterLocale: locale },
        )
        await transition(result.metadataSynced, result.id)
      } catch (error) {
        setError(error)
      }
    },
  })
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <section className="rounded-box border-base-300 bg-base-100 border p-5 sm:p-7">
        <h1 className="mb-3 text-3xl font-bold">
          {hasId ? t("Household settings") : t("Create your household")}
        </h1>
        {!hasId && (
          <p className="mb-5">
            {t(
              "A household keeps your recipes and shopping list together. You can use it on your own and invite people later.",
            )}
          </p>
        )}
        <form
          onSubmit={async (event) => {
            event.preventDefault()
            await form.handleSubmit()
          }}
        >
          <fieldset disabled={confirmLeave || leaving} className="min-w-0">
            <form.AppField name="name">
              {(field) => (
                <field.TextField
                  label={t("Household name")}
                  placeholder={t("My kitchen")}
                />
              )}
            </form.AppField>
            <form.AppField name="description">
              {(field) => (
                <field.TextField label={t("Description (optional)")} />
              )}
            </form.AppField>
            <form.AppField name="timeZone">
              {(field) => (
                <field.TextField
                  label={t("Time zone")}
                  suggestions={zones}
                  placeholder="Europe/Berlin"
                />
              )}
            </form.AppField>
            <p className="mb-4 text-sm">
              {t(
                "Search by city, for example Europe/Berlin. Everyone’s meals, shopping days and reminders use this time zone.",
              )}
            </p>
            {!confirmLeave && <FormError error={error} />}
            <div className="flex flex-wrap gap-3">
              <form.AppForm>
                <form.SubscribeButton
                  label={hasId ? t("Save household") : t("Create household")}
                />
              </form.AppForm>
              <Link className="btn btn-ghost" href="/group">
                {t("Cancel")}
              </Link>
            </div>
          </fieldset>
        </form>
      </section>
      {hasId && (
        <section className="rounded-box border-error/30 bg-base-100 border p-5">
          <h2 className="mb-2 text-xl font-semibold">
            {t("Leave this household")}
          </h2>
          <p className="mb-4">
            {t(
              "Recipes stay here. Your shares will be revoked. Choose another default before leaving. The last member cannot leave.",
            )}
          </p>
          {!confirmLeave ? (
            <button
              className="btn btn-outline btn-error"
              disabled={update.isPending}
              onClick={() => {
                setError(undefined)
                setConfirmLeave(true)
              }}
            >
              {t("Leave household…")}
            </button>
          ) : (
            <div
              role="group"
              aria-label={t("Confirm leaving household")}
              className="space-y-3"
            >
              <p className="font-semibold">{t("Leave this household now?")}</p>
              <FormError error={error} />
              <div className="flex flex-wrap gap-3">
                <button
                  className="btn btn-error"
                  disabled={leaving}
                  aria-busy={leaving}
                  onClick={async () => {
                    setLeaving(true)
                    setError(undefined)
                    try {
                      const result = await leave.mutateAsync()
                      await transition(
                        result.metadataSynced,
                        result.groupId ?? undefined,
                      )
                    } catch (error) {
                      setError(error)
                      setLeaving(false)
                    }
                  }}
                >
                  {leaving ? t("Leaving…") : t("Yes, leave household")}
                </button>
                <button
                  className="btn"
                  disabled={leaving}
                  onClick={() => {
                    setError(undefined)
                    setConfirmLeave(false)
                  }}
                >
                  {t("Stay in household")}
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
