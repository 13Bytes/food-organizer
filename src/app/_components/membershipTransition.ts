"use client"

import { useAuth } from "@clerk/nextjs"
import { useQueryClient } from "@tanstack/react-query"
import { api } from "~/trpc/react"

type Transition = {
  sync: () => Promise<{ metadataSynced: boolean }>
  refreshToken: () => Promise<unknown>
  clearCache: () => Promise<void>
  navigate: (path: string) => void
}

/** Call only after the membership mutation has committed successfully. */
export async function finishMembershipChange(
  metadataSynced: boolean,
  dependencies: Transition,
) {
  let needsRefresh = false
  try {
    if (!metadataSynced)
      metadataSynced = (await dependencies.sync()).metadataSynced
    if (metadataSynced) await dependencies.refreshToken()
    else needsRefresh = true
  } catch {
    needsRefresh = true
  }
  // Destroy data from the previous household and replace the entire application session.
  await dependencies.clearCache()
  dependencies.navigate(needsRefresh ? "/group?refresh=required" : "/group")
}

export function useMembershipTransition() {
  const { getToken } = useAuth()
  const queryClient = useQueryClient()
  const sync = api.groups.syncMembership.useMutation()
  return (metadataSynced: boolean, groupId?: string) =>
    finishMembershipChange(metadataSynced, {
      sync: () => sync.mutateAsync(),
      refreshToken: () => getToken({ skipCache: true }),
      clearCache: async () => {
        await queryClient.cancelQueries()
        queryClient.clear()
      },
      navigate: (path) =>
        window.location.assign(groupId ? "/h/" + groupId + path : path),
    })
}
