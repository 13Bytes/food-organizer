import GroupForm from "~/app/_components/groupForm";
import { auth } from '@clerk/nextjs/server';
import { api } from "~/trpc/server";

export default async function ManageGroupPage() {
  const { userId, sessionClaims } = await auth();
  const groupId = sessionClaims?.metadata.groupId
  if (!userId) {
    return null;
  }

  if (groupId == undefined) {
    return (
      <div className="px-4">
        <GroupForm />
      </div>
    )
  }
  else {
    return (
      <div className="px-4">
        <GroupForm groupId={groupId} />
      </div>
    )
  }
}