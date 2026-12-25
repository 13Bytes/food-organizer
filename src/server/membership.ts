import { db } from "./db"

// Clerk identifies the user. A custom session claim may be absent or stale.
export async function getUserGroupId(userId: string) {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { groupId: true },
  })
  return user?.groupId ?? null
}
