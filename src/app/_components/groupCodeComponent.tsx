"use client"

import { useState } from "react"
import { api } from "~/trpc/react"
import LoadingIndicator from "./loadingIndicator"
import { FormError, RequestError } from "./requestState"

export default function GroupCodeComponent() {
  const group = api.groups.getMyGroup.useQuery()
  const create = api.groups.createCode.useMutation()
  const revoke = api.groups.revokeCode.useMutation()
  const utils = api.useUtils()
  const [error, setError] = useState<unknown>()
  const [message, setMessage] = useState("")
  const [confirmCode, setConfirmCode] = useState<string>()
  const [busy, setBusy] = useState(false)
  if (group.isLoading) return <LoadingIndicator />
  if (group.error)
    return <RequestError error={group.error} retry={group.refetch} />
  const copy = async (value: string) => {
    setError(undefined)
    setMessage("")
    try {
      await navigator.clipboard.writeText(value)
      setMessage("Copied to clipboard.")
    } catch {
      setError(
        new Error(
          "Copy was unavailable. Select and copy the invitation code below.",
        ),
      )
    }
  }
  return (
    <section className="p-5 sm:p-6">
      <h2 className="text-xl font-semibold">Invite someone</h2>
      <p className="my-3">
        Each invitation can be used once and expires after 31 days. Anyone with
        the link can join, so share it with the person you want to invite.
      </p>
      <FormError error={error} />
      <p className="text-sm" role="status">
        {message}
      </p>
      <ul className="my-4 space-y-4">
        {group.data?.groupInviteCodes.map((invite) => (
          <li
            key={invite.code}
            className="rounded-box border-base-300 border p-3"
          >
            <code className="block text-sm break-all select-all">
              {invite.code}
            </code>
            <p className="my-2 text-sm">
              Expires{" "}
              {new Intl.DateTimeFormat("en", {
                dateStyle: "medium",
                timeZone: group.data?.timeZone,
              }).format(invite.expiresAt)}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                className="btn btn-sm btn-primary"
                onClick={() =>
                  copy(
                    `${window.location.origin}/group?code=${encodeURIComponent(invite.code)}`,
                  )
                }
              >
                Copy invitation link
              </button>
              <button
                className="btn btn-sm btn-ghost"
                onClick={() => copy(invite.code)}
              >
                Copy code
              </button>
              <button
                className="btn btn-sm btn-outline"
                disabled={busy}
                onClick={() => setConfirmCode(invite.code)}
              >
                Revoke…
              </button>
            </div>
            {confirmCode === invite.code && (
              <div
                className="mt-3"
                role="group"
                aria-label="Confirm invitation revocation"
              >
                <p className="mb-2 text-sm">
                  This invitation will stop working immediately.
                </p>
                <button
                  className="btn btn-sm btn-error mr-2"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true)
                    setError(undefined)
                    setMessage("")
                    try {
                      await revoke.mutateAsync({ code: invite.code })
                      setConfirmCode(undefined)
                      setMessage("Invitation revoked.")
                      await utils.groups.invalidate()
                    } catch (error) {
                      setError(error)
                    } finally {
                      setBusy(false)
                    }
                  }}
                >
                  Revoke invitation
                </button>
                <button
                  className="btn btn-sm"
                  disabled={busy}
                  onClick={() => setConfirmCode(undefined)}
                >
                  Keep invitation
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {!group.data?.groupInviteCodes.length && (
        <p className="mb-4 text-sm">No active invitations.</p>
      )}
      <button
        className="btn btn-primary"
        disabled={busy}
        aria-busy={busy}
        onClick={async () => {
          setBusy(true)
          setError(undefined)
          setMessage("")
          try {
            await create.mutateAsync()
            await utils.groups.invalidate()
            setMessage("Invitation ready to share.")
          } catch (error) {
            setError(error)
          } finally {
            setBusy(false)
          }
        }}
      >
        {create.isPending ? "Creating…" : "Create invitation"}
      </button>
    </section>
  )
}
