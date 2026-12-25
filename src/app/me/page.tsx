"use client"
import { useRouter } from "next/navigation"
import { LanguageSwitch, useI18n } from "~/i18n/client"

import Link from "~/app/_components/householdLink"
import { useState } from "react"
import { useAppForm } from "~/server/forms/forms"
import { api, type RouterOutputs } from "~/trpc/react"
import LoadingIndicator from "~/app/_components/loadingIndicator"
import { SignOutButton } from "~/app/_components/signOutButton"
import { zUpdateUser, type zUpdateUserType } from "~/types/validators"
import { FormError, RequestError } from "~/app/_components/requestState"

export default function AccountPage() {
  const { t } = useI18n()

  const user = api.users.getMe.useQuery()
  const router = useRouter()
  return (
    <div className="mx-auto max-w-xl px-4 py-5">
      <section className="rounded-box border-base-300 bg-base-100 border p-5 sm:p-7">
        <h1 className="mb-5 text-3xl font-bold">{t("Your profile")}</h1>
        <label className="mb-5 flex items-center justify-between gap-3">
          {t("Language")}
          <LanguageSwitch onChange={() => router.refresh()} />
        </label>
        {user.isLoading ? (
          <LoadingIndicator />
        ) : user.error ? (
          <RequestError error={user.error} retry={user.refetch} />
        ) : user.data?.groupId ? (
          <ProfileForm user={user.data} />
        ) : (
          <Link href="/group" className="btn btn-primary">
            {t("Set up household")}
          </Link>
        )}
        <div className="border-base-300 mt-6 border-t pt-5">
          <SignOutButton />
        </div>
      </section>
    </div>
  )
}

function ProfileForm({
  user,
}: {
  user: NonNullable<RouterOutputs["users"]["getMe"]>
}) {
  const { t } = useI18n()

  const update = api.users.updateUser.useMutation()
  const utils = api.useUtils()
  const [error, setError] = useState<unknown>()
  const [saved, setSaved] = useState(false)
  const defaultValues: zUpdateUserType = {
    name: user.name ?? "",
    phoneNumber: user.phoneNumber ?? "",
    remindersEnabled: user.remindersEnabled,
  }
  const form = useAppForm({
    defaultValues,
    validators: { onChange: zUpdateUser },
    onSubmit: async ({ value }) => {
      setError(undefined)
      setSaved(false)
      try {
        await update.mutateAsync(value)
        await utils.users.invalidate()
        setSaved(true)
      } catch (error) {
        setError(error)
      }
    },
  })
  return (
    <form
      onChange={() => setSaved(false)}
      onSubmit={async (event) => {
        event.preventDefault()
        await form.handleSubmit()
      }}
    >
      <form.AppField name="name">
        {(field) => (
          <field.TextField label={t("Your name")} autoComplete="name" />
        )}
      </form.AppField>
      <form.AppField name="phoneNumber">
        {(field) => (
          <field.TextField
            type="tel"
            autoComplete="tel"
            label={t("Phone number (optional)")}
            placeholder="+49…"
          />
        )}
      </form.AppField>
      <p className="mb-4 text-sm">
        {t("Use an international phone number. Clear the field to remove it.")}
      </p>
      <form.AppField name="remindersEnabled">
        {(field) => (
          <field.SwitchField label={t("Send me daily meal reminders by SMS")} />
        )}
      </form.AppField>
      <p className="mb-4 text-sm">
        {t(
          "Reminders need a phone number and a planned meal. They use your household’s time zone. You can turn them off here at any time.",
        )}
      </p>
      <FormError error={error} />
      {saved && (
        <p role="status" className="alert alert-success mb-4">
          {t("Profile saved.")}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <form.AppForm>
          <form.SubscribeButton label={t("Save profile")} />
        </form.AppForm>
        <Link className="btn btn-outline" href="/group">
          {t("Household")}
        </Link>
      </div>
    </form>
  )
}
