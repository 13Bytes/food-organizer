import Link from "next/link";

import { auth } from "~/server/auth";
import { api, HydrateClient } from "~/trpc/server";

export default async function Group() {
    const session = await auth();
    const personalInfo = await api.users.getMe()

    return (
        <HydrateClient>
            <div className="container flex flex-col items-center justify-center">
                <h1 className="text-3xl font-bold">Group <span className="font-normal">{personalInfo.group.name}</span></h1>
                <p className="text-xl">{personalInfo.group.description}</p>
            </div>
            <div className="container flex flex-col items-center justify-center">
                {personalInfo.group.users.map((member) => (
                    <div key={member.id} className="flex flex-row items-center justify-between w-full p-4 border-b border-base-300">
                        <div className="flex flex-row items-center gap-x-4">
                            <div className="flex flex-col">
                                <h2 className="font-bold">{member.name}</h2>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </HydrateClient >
    )
}
