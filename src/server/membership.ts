import { db } from "./db"

// Clerk identifies the user. A custom session claim may be absent or stale.
export async function getUserGroupId(
  userId: string,
  requested?: string | null,
) {
  if (requested)
    return (
      (
        await db.groupMembership.findUnique({
          where: { userId_groupId: { userId, groupId: requested } },
          select: { groupId: true },
        })
      )?.groupId ?? null
    )
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { groupId: true },
  })
  return user?.groupId ?? null
}
