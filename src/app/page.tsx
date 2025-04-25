import { auth } from "~/server/auth";
import { HydrateClient } from "~/trpc/server";

export default async function Home() {
  const session = await auth();

  return (
    <HydrateClient>
        <div className="container flex flex-col items-center justify-center gap-12">
          <div className="flex flex-col items-center gap-2">
            <p className="text-2xl">
            </p>

            <div className="flex flex-col items-center justify-center gap-4">
              <p className="text-center text-2xl">
                {session && <span>Logged in as {session.user?.name}</span>}
              </p>
            </div>

            <p><span className="font-bold">Session:</span> {JSON.stringify(session)}</p>
          </div>
        </div>
    </HydrateClient>
  )
}
