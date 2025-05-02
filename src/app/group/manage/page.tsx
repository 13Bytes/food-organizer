import GroupForm from "~/app/_components/groupForm";
import { auth } from "~/server/auth";

export default async function ManageGroupPage() {
    const session = await auth();
    if(!session) {
        return <></>
    }
    if(session?.user.groupId === null) {
        return (
          <div className="px-4">
            <GroupForm />
          </div>
        )
    }
    else{
        return (
          <div className="px-4">
            <GroupForm groupId={session.user.groupId} />
          </div>
        )
    }

}