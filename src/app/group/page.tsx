import Link from "next/link";
import { api, HydrateClient } from "~/trpc/server";
import { auth } from '@clerk/nextjs/server'
import JoinGroupForm from "../_components/joinGroupForm";
import GroupCodeComponent from "../_components/groupCodeComponent";
import { PencilSquareIcon, UserGroupIcon } from "@heroicons/react/24/outline";

export default async function Group() {
  const { userId, sessionClaims } = await auth();
  const groupId = sessionClaims?.metadata.groupId
  if (!userId) {
    return null;
  }

  if (groupId === undefined) {
    return (
      <div className="px-4">
        <JoinGroupForm />
      </div>
    )
  }
  else {
    const group = await api.groups.getMyGroup()
    const personalInfo = await api.users.getMe()
    return (
      <HydrateClient>
        <div className="container space-y-10 mt-3 px-4">
          <div className="flex justify-start items-center gap-3">
            <h1 className="text-2xl font-bold">{group.name}</h1>
            <div className="grow"></div>
            <Link href="/group/manage" className="btn btn-secondary">
              <UserGroupIcon className="h-5 w-5" />
              Manage Group
            </Link>
            <Link href="/me" className="btn btn-primary">
              <PencilSquareIcon className="h-5 w-5" />
              Edit Profile
            </Link>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="card bg-base-200 shadow-xl">
              <div className="flex flex-col items-center justify-center mt-4 rounded-box p-4 ">
                <p className="font-bold text-xl">Group Members</p>
                <ul className="list-disc list-inside">
                  {group.users.map((user) => (
                    <li key={user.id}>
                      {user.name == undefined ? "Anonymous" : user.name}
                      {user.id == userId && <span className="badge badge-primary badge-sm ml-2 mb-1">You</span>}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="card bg-base-200 shadow-xl">
              <GroupCodeComponent />
            </div>
          </div>
        </div>
      </HydrateClient>
    )
  }
}
