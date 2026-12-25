"use client"
import { useI18n } from "~/i18n/client"

import { useClerk } from "@clerk/nextjs"
import { useQueryClient } from "@tanstack/react-query"
import { useState } from "react"

export function SignOutButton() {
  const { t } = useI18n()

  const { signOut } = useClerk()
  const queryClient = useQueryClient()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(false)
  return (
    <div>
      <button
        className="btn btn-sm sm:btn-md"
        disabled={pending}
        aria-busy={pending}
        onClick={async () => {
          setPending(true)
          setError(false)
          try {
            await queryClient.cancelQueries()
            queryClient.clear()
            await signOut({ redirectUrl: "/" })
          } catch {
            setError(true)
            setPending(false)
          }
        }}
      >
        {pending ? t("Signing out…") : t("Sign out")}
      </button>
      {error && (
        <p role="alert" className="text-error max-w-40 text-sm">
          {t("Sign out failed. Try again.")}
        </p>
      )}
    </div>
  )
}
