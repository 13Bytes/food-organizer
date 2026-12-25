"use client"
import { useI18n } from "~/i18n/client"

import { useAuth } from "@clerk/nextjs"
import { useState } from "react"
import { api } from "~/trpc/react"

export default function MembershipRecovery() {
  const { t } = useI18n()

  const { getToken } = useAuth()
  const sync = api.groups.syncMembership.useMutation()
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)

  async function retry() {
    setPending(true)
    setFailed(false)
    try {
      const { metadataSynced } = await sync.mutateAsync()
      if (metadataSynced && (await getToken({ skipCache: true }))) {
        window.location.replace("/group")
        return
      }
    } catch {
      // The membership change already committed. Only session sync failed.
    }
    setFailed(true)
    setPending(false)
  }

  return (
    <section
      className="alert alert-info mb-6 flex flex-wrap"
      aria-label={t("Household session")}
    >
      <p>
        {t(
          "Your household changes are saved. You can keep using the app while session sync is unavailable.",
        )}
      </p>
      <button
        className="btn btn-sm"
        disabled={pending}
        aria-busy={pending}
        onClick={() => void retry()}
      >
        {pending ? t("Syncing...") : t("Retry sync")}
      </button>
      {failed && (
        <p role="alert">{t("Session sync failed again. Please try later.")}</p>
      )}
    </section>
  )
}
