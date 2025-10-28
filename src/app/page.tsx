import { auth } from '@clerk/nextjs/server';
import { api, HydrateClient } from "~/trpc/server";
import Link from "next/link";
import { BuildingStorefrontIcon, CalendarDaysIcon, BookOpenIcon } from "@heroicons/react/24/solid";

export default async function Home() {
  const { userId } = await auth();
  const userData = userId ? await api.users.getMe() : undefined;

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
              {userId ? (
                <Link href="/shopping">
                  <button className="btn btn-neutral rounded">
                    Go to your Shopping List
                  </button>
                </Link>
              ) : (
                  <Link href={{ pathname: '/sign-in', query: { redirect_url: '/' } }}>
                  <button className="btn btn-neutral">
                    Get Started
                  </button>
                </Link>
              )}
            </div>
          </div>
        </section>

        {/* Features Section */}
        <div className="container mx-auto px-4 py-16">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            <div className="rounded-lg bg-base-100 p-6 shadow-lg">
              <BookOpenIcon className="h-12 w-12 text-primary" />
              <h2 className="mt-4 text-xl font-bold">Recipe Management</h2>
              <p className="mt-2 text-base-content">
                Store and organize your favorite recipes in one place.
              </p>
            </div>
            <div className="rounded-lg bg-base-100 p-6 shadow-lg">
              <CalendarDaysIcon className="h-12 w-12 text-primary" />
              <h2 className="mt-4 text-xl font-bold">Meal Planning</h2>
              <p className="mt-2 text-base-content">
                Plan your meals ahead - together with your family or friends.
              </p>
            </div>
            <div className="rounded-lg bg-base-100 p-6 shadow-lg">
              <BuildingStorefrontIcon className="h-12 w-12 text-primary" />
              <h2 className="mt-4 text-xl font-bold">Smart Shopping Lists</h2>
              <p className="mt-2 text-base-content">
                Get an automatically generated shopping list. Never forget an item again!
              </p>
            </div>
          </div>
        </div>

        <div className="px-4 text-center">
          <div className="collapse wrap-anywhere bg-base-100 border-base-300 border">
            <input type="checkbox" />
            <div className="collapse-title font-semibold">Debugging-Infos</div>
            <div className="collapse-content text-sm">
              <p className="font-bold">User ID</p>
              <p className="font-mono">
                {userId && JSON.stringify(userId)}
              </p>

              <p className="font-bold">DB</p>
              <p className="font-mono">
              {userData && JSON.stringify(userData)}
              </p>

            </div>
          </div>
        </div>
      </main>
    </HydrateClient>
  );
}
