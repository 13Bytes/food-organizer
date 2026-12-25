import Link from "next/link"
import Image from "next/image"
import { SignOutButton } from "./signOutButton"
import { MenuItems, VisitorMenu } from "./headerMenuItems"

export function Header({
  signedIn,
  member,
}: {
  signedIn: boolean
  member: boolean
}) {
  return (
    <header className="border-base-300 bg-base-100 border-b">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-end gap-x-3 px-4 py-2 sm:justify-between sm:px-8 sm:py-0">
        <Link
          href="/"
          className="hidden items-center gap-2 py-5 text-xl font-bold tracking-tight sm:flex"
        >
          <Image src="/food-organizer.svg" width={36} height={36} alt="" />
          Food Organizer
        </Link>
        {signedIn && (
          <Link
            href="/"
            className="text-primary mr-auto py-2 text-sm font-semibold sm:hidden"
          >
            Home
          </Link>
        )}
        {member && (
          <nav
            aria-label="Main navigation"
            className="order-last w-full lg:order-none lg:w-auto"
          >
            <MenuItems />
          </nav>
        )}
        {signedIn ? <SignOutButton /> : <VisitorMenu />}
      </div>
    </header>
  )
}
