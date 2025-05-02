import Link from "next/link";

import { auth } from "~/server/auth";
import { api, HydrateClient } from "~/trpc/server";
import JoinGroupForm from "../_components/joinGroupForm";
import GroupCodeComponent from "../_components/groupCodeComponent";
import { PencilSquareIcon } from "@heroicons/react/24/outline";

export default async function Group() {
    const session = await auth();
    if (session?.user.groupId === null) {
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
                    <div className="bg-base-200 rounded-box border-base-300 border p-4 space-y-10">
                        <div className="container flex flex-col items-center justify-center">
                            <h1 className="text-3xl font-bold">Group <span className="font-normal">{personalInfo.group!.name}</span></h1>
                            <p className="text-xl">{personalInfo.group!.description}</p>
                            <Link href="/group/manage" type="button" className="btn mt-3 btn-outline">
                                <PencilSquareIcon className="h-6 w-6" />
                                Edit
                            </Link>
                        </div>
                        <div className="container flex flex-col items-center justify-center mt-7">
                            <p className="font-bold text-xl">Current Members:</p>
                            <div className="list-row">
                                {group.users.map((member) => (
                                    <div key={member.id} className="">
                                        <p className="font-light card">{member.name}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                    <div className="">
                        <GroupCodeComponent />
                    </div>
                </div>
            </HydrateClient >
        )
    }
}
