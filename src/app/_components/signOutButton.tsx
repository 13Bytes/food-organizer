"use client"
import { useI18n } from "~/i18n/client"

import { useClerk } from "@clerk/nextjs"
import { LogOut } from "lucide-react"
import { useQueryClient } from "@tanstack/react-query"
import { useState } from "react"

export function SignOutButton() {
  const { t } = useI18n()

  const { signOut } = useClerk()
  const queryClient = useQueryClient()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(false)
  return (
    <div className="space-y-2">
      <button
        type="button"
        className="btn btn-outline w-full sm:w-auto"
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
        <LogOut size={18} aria-hidden />
        {pending ? t("Signing out…") : t("Sign out")}
      </button>
      {error && (
        <p role="alert" className="text-error text-sm">
          {t("Sign out failed. Try again.")}
        </p>
      )}
    </div>
  )
}
