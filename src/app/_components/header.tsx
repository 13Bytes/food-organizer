import Link from "next/link"
import { auth } from "@clerk/nextjs/server"
import { CookingPot } from "lucide-react"
import { SignOutButton } from "./signOutButton"
import { MenuItems } from "./headerMenuItems"

export async function Header() {
  const { userId, sessionClaims } = await auth()
  const member = !!userId && !!sessionClaims?.metadata?.groupId
  return (
    <header className="border-base-300 bg-base-100 border-b">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-3 px-4 sm:px-8">
        <Link
          href="/"
          className="flex items-center gap-2 py-4 text-lg font-bold tracking-tight sm:py-5 sm:text-xl"
        >
          <span className="bg-primary text-primary-content grid size-9 place-items-center rounded-xl">
            <CookingPot size={23} aria-hidden />
          </span>
          Food Organizer
        </Link>
        {member && (
          <nav
            aria-label="Main navigation"
            className="order-last w-full lg:order-none lg:w-auto"
          >
            <MenuItems />
          </nav>
        )}
        {userId ? (
          <SignOutButton />
        ) : (
          <div className="flex items-center gap-6">
            <Link
              href="/#how-it-works"
              className="hover:text-primary hidden text-sm font-semibold sm:block"
            >
              How it works
            </Link>
            <Link
              href="/sign-in?redirect_url=%2F"
              className="btn btn-outline btn-primary rounded-xl"
            >
              Sign in
            </Link>
          </div>
        )}
      </div>
    </header>
  )
}
