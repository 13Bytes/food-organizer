"use client"

import Link from "next/link"
import { useState } from "react"
import { useAppForm } from "~/server/forms/forms"
import { api, type RouterOutputs } from "~/trpc/react"
import LoadingIndicator from "~/app/_components/loadingIndicator"
import { zUpdateUser, type zUpdateUserType } from "~/types/validators"
import { FormError, RequestError } from "~/app/_components/requestState"

export default function AccountPage() {
  const user = api.users.getMe.useQuery()
  if (user.isLoading) return <LoadingIndicator />
  if (user.error)
    return <RequestError error={user.error} retry={user.refetch} />
  if (!user.data)
    return (
      <div className="mx-auto max-w-xl p-5">
        <h1 className="text-2xl font-bold">Set up your household first</h1>
        <Link href="/group" className="btn btn-primary mt-4">
          Set up household
        </Link>
      </div>
    )
  return <ProfileForm user={user.data} />
}

function ProfileForm({
  user,
}: {
  user: NonNullable<RouterOutputs["users"]["getMe"]>
}) {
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
    <div className="mx-auto max-w-xl px-4 py-5">
      <section className="rounded-box border-base-300 bg-base-100 border p-5 sm:p-7">
        <h1 className="mb-5 text-3xl font-bold">Your profile</h1>
        <form
          onChange={() => setSaved(false)}
          onSubmit={async (event) => {
            event.preventDefault()
            await form.handleSubmit()
          }}
        >
          <form.AppField name="name">
            {(field) => (
              <field.TextField label="Your name" autoComplete="name" />
            )}
          </form.AppField>
          <form.AppField name="phoneNumber">
            {(field) => (
              <field.TextField
                type="tel"
                autoComplete="tel"
                label="Phone number (optional)"
                placeholder="+49…"
              />
            )}
          </form.AppField>
          <p className="mb-4 text-sm">
            Use an international phone number. Clear the field to remove it.
          </p>
          <form.AppField name="remindersEnabled">
            {(field) => (
              <field.SwitchField label="Send me daily meal reminders by SMS" />
            )}
          </form.AppField>
          <p className="mb-4 text-sm">
            Reminders need a phone number and a planned meal. They use your
            household’s time zone. You can turn them off here at any time.
          </p>
          <FormError error={error} />
          {saved && (
            <p role="status" className="alert alert-success mb-4">
              Profile saved.
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <form.AppForm>
              <form.SubscribeButton label="Save profile" />
            </form.AppForm>
            <Link className="btn btn-ghost" href="/group">
              Back to household
            </Link>
          </div>
        </form>
      </section>
    </div>
  )
}
