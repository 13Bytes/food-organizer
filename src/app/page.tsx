import { auth } from "~/server/auth";
import { api, HydrateClient } from "~/trpc/server";
import Link from "next/link";
import { BuildingStorefrontIcon, CalendarDaysIcon, BookOpenIcon } from "@heroicons/react/24/solid";


export default async function Home() {
  const session = await auth();
  const userData = await api.users.getMe();
  return (
    <HydrateClient>
      <main className="flex w-full flex-col">
        <section className="w-full bg-gradient-to-r from-primary to-secondary py-20">
          <div className="container mx-auto px-4">
            <div className="flex flex-col items-center text-center text-white drop-shadow-md">
              <h1 className="mb-6 text-5xl font-bold text-shadow-accent">Organize Your Food Like Never Before</h1>
              <p className="mb-8 max-w-2xl text-xl text-shadow-accent">
                Never forget what you need to buy next week!
              </p>
              {session ? (
                <Link href="/shopping">
                  <button className="btn btn-neutral">
                    Go to your Shopping List
                  </button>
                </Link>
              ) : (
                <Link href="/api/auth/signin">
                  <button className="btn btn-neutral">
                    Get Started
                  </button>
                </Link>
              )}
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section className="py-16">
          <div className="container mx-auto px-4">
            <div className="grid gap-8 md:grid-cols-3">
              <div className="rounded-lg bg-white p-6 shadow-lg">
                <div className="mb-4 text-4xl">
                  <BookOpenIcon className="h-12 w-12 text-emerald-800" />
                </div>
                <h3 className="mb-2 text-xl font-semibold">Store your recipes</h3>
                <p className="text-gray-600">
                  Store all your recipes in one place.
                  Easily modify them to your liking.
                </p>
              </div>
              <div className="rounded-lg bg-white p-6 shadow-lg">
                <div className="mb-4 text-4xl">
                  <CalendarDaysIcon className="h-12 w-12 text-emerald-800" />
                </div>
                <h3 className="mb-2 text-xl font-semibold">Plan your meals</h3>
                <p className="text-gray-600">
                  Plan out your meals for the next days.
                  Collaborate with your family or friends.
                </p>
              </div>
              <div className="rounded-lg bg-white p-6 shadow-lg">
                <div className="mb-4 text-4xl">
                  <BuildingStorefrontIcon className="h-12 w-12 text-emerald-800" />
                </div>
                <h3 className="mb-2 text-xl font-semibold">Go shopping</h3>
                <p className="text-gray-600">
                  Get a automatically generated grocery list based on your plan.
                  You can of course also manually add items to your shopping list.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* User Status (if logged in) */}
        <div className="px-4 flex text-center">
          <div className="collapse bg-base-100 border-base-300 border">
            <input type="checkbox" />
            <div className="collapse-title font-semibold">Debugging-Infos</div>
            <div className="collapse-content text-sm">
              <p className="font-bold">Session</p>
              {session && JSON.stringify(session)}

              <p className="font-bold">DB</p>
              {userData && JSON.stringify(userData)}
            </div>
          </div>
        </div>
      </main>
    </HydrateClient>
  );
}
