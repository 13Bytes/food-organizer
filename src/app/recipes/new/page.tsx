import NewRecipe from "~/app/_components/newRecipe"
import { api } from "~/trpc/server"
import { redirect } from "next/navigation"

export default async function New() {
  const me = await api.users.getMe()
  const owner = me?.memberships.find((m) => m.groupId === me.defaultGroupId)
  if (!owner || !me?.groupId) redirect("/group")
  return (
    <NewRecipe
      defaultId={owner.groupId}
      active={me.groupId}
      groups={me.memberships.map((m) => ({
        id: m.groupId,
        name: m.group.name,
      }))}
    />
  )
}
