import ImageCleanup from "~/app/_components/imageCleanup"
import GroupForm from "~/app/_components/groupForm"
import { auth } from "@clerk/nextjs/server"
import { api } from "~/trpc/server"

export default async function ManageGroupPage() {
  const { userId } = await auth()
  if (!userId) return null
  const me = await api.users.getMe()
  return (
    <div className="px-4 py-5">
      <GroupForm groupId={me?.groupId ?? undefined} />
      {me?.groupId && <ImageCleanup />}
    </div>
  )
}
