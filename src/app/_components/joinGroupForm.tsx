"use client"
import { useI18n } from "~/i18n/client"

import Link from "~/app/_components/householdLink"
import { useState } from "react"
import { useAppForm } from "~/server/forms/forms"
import { api } from "~/trpc/react"
import { zJoinGroup } from "~/types/validators"
import { FormError } from "./requestState"
import { useMembershipTransition } from "./membershipTransition"

export default function JoinGroupForm({ code = "" }: { code?: string }) {
  const { t } = useI18n()

  const join = api.groups.joinGroup.useMutation()
  const transition = useMembershipTransition()
  const [error, setError] = useState<unknown>()
  const form = useAppForm({
    defaultValues: { groupCode: code },
    validators: { onChange: zJoinGroup },
    onSubmit: async ({ value }) => {
      setError(undefined)
      try {
        const result = await join.mutateAsync(value)
        await transition(result.metadataSynced, result.groupId)
      } catch (error) {
        setError(error)
      }
    },
  })
  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-3xl font-bold">{t("Set up your kitchen")}</h1>
      <p className="mt-3 max-w-2xl">
        {t(
          "A household is your shared collection of recipes, meal plans, and shopping lists. Start on your own or join people you cook with.",
        )}
      </p>
      <div className="mt-7 grid grid-cols-1 gap-5 md:grid-cols-2">
        <section className="rounded-box border-base-300 bg-base-100 flex min-w-0 flex-col border p-5 sm:p-6">
          <h2 className="text-xl font-semibold">{t("Start a household")}</h2>
          <p className="my-4">
            {t(
              "Just you? That works too. Choose a name and start planning. You can invite others whenever you want.",
            )}
          </p>
          <Link
            href="/group/create"
            className="btn btn-primary mt-auto self-start"
          >
            {t("Create household")}
          </Link>
        </section>
        <section className="rounded-box border-base-300 bg-base-100 flex min-w-0 flex-col border p-5 sm:p-6">
          <h2 className="text-xl font-semibold">{t("Join a household")}</h2>
          <p className="my-4">
            {t(
              "Paste a one-time invitation code from someone in the household.",
            )}
          </p>
          <form
            className="mt-auto"
            onSubmit={async (event) => {
              event.preventDefault()
              await form.handleSubmit()
            }}
          >
            <form.AppField name="groupCode">
              {(field) => (
                <field.TextField
                  label={t("Invitation code")}
                  placeholder={t("Paste your invitation code")}
                />
              )}
            </form.AppField>
            <FormError error={error} />
            <form.AppForm>
              <form.SubscribeButton label={t("Join household")} />
            </form.AppForm>
          </form>
        </section>
      </div>
    </div>
  )
}
