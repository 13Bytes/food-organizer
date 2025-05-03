import Link from "next/link";
import { api, HydrateClient } from "~/trpc/server";
import { auth } from '@clerk/nextjs/server'
import JoinGroupForm from "../_components/joinGroupForm";
import GroupCodeComponent from "../_components/groupCodeComponent";
import { PencilSquareIcon } from "@heroicons/react/24/outline";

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
            <div className="container space-y-10 px-4">
              <div className="flex justify-between items-center">
                <h1 className="text-2xl font-bold">{group.name}</h1>
                <Link href="/group/manage" className="btn btn-primary">
                  <PencilSquareIcon className="h-5 w-5" />
                  Manage Group
                </Link>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="card bg-base-100 shadow-xl">
                  <div className="card-body">
                    <h2 className="card-title">Group Members</h2>
                    <ul className="list-disc list-inside">
                      {group.users.map((user) => (
                        <li key={user.id}>{user.name}</li>
                      ))}
                    </ul>
                  </div>
                </div>
                <div className="card bg-base-100 shadow-xl">
                  <div className="card-body">
                    <h2 className="card-title">Invite Code</h2>
                    <GroupCodeComponent />
                        </div>
                </div>
              </div>
            </div>
          </HydrateClient>
        )
    }
}
