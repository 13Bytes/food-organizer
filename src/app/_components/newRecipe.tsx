"use client"
import { useState } from "react"
import { TRPCReactProvider } from "~/trpc/react"
import { HouseholdProvider } from "./householdLink"
import EditRecipe, { type RecipeDraft } from "./editRecipe"

export default function NewRecipe({
  defaultId,
  active,
  groups,
}: {
  defaultId: string
  active: string
  groups: { id: string; name: string }[]
}) {
  const [selection, setSelection] = useState<{
    owner: string
    draft?: RecipeDraft
  }>({ owner: defaultId })
  const { owner, draft } = selection
  return (
    <TRPCReactProvider key={owner} groupId={owner}>
      <HouseholdProvider value={owner}>
        <EditRecipe
          destination={{
            owner,
            defaultId,
            active,
            groups,
            draft,
            change: (owner, draft) => setSelection({ owner, draft }),
          }}
        />
      </HouseholdProvider>
    </TRPCReactProvider>
  )
}
