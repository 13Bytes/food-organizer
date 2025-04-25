import GroupForm from "~/app/_components/groupForm";
import { auth } from "~/server/auth";

export default async function ManageGroupPage() {
    const session = await auth();
    if(!session) {
        return <></>
    }
    if(session?.user.groupId === null) {
        return (
            <GroupForm />
        )
    }
    else{
        return (
            <GroupForm groupId={session.user.groupId} />
        )
    }

}