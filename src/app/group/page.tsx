import Link from "next/link";

import { auth } from "~/server/auth";
import { api, HydrateClient } from "~/trpc/server";

export default async function Group() {
    const session = await auth();

    return (
        <HydrateClient>
            <div className="container flex flex-col items-center justify-center gap-12">
                <ul className="list bg-base-100 rounded-box shadow-md">

                    <li className="list-row">
                        <div>
                            <div>Dio Lupa</div>
                            <div className="text-xs uppercase font-semibold opacity-60">Remaining Reason</div>
                        </div>
                        <div>
                            <div>Dio Lupa</div>
                            <div className="text-xs uppercase font-semibold opacity-60">Remaining Reason</div>
                        </div>
                    </li>

                  
                </ul>
            </div>
        </HydrateClient >
    )
}
