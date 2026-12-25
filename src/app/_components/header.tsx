import { getI18n } from "~/i18n/server"
import { LanguageSwitch } from "~/i18n/client"
import Link from "next/link"
import Image from "next/image"
import { SignOutButton } from "./signOutButton"
import { MenuItems, VisitorMenu } from "./headerMenuItems"

export async function Header({
  signedIn,
  member,
}: {
  signedIn: boolean
  member: boolean
}) {
  const { t } = await getI18n()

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
            {t("Home")}
          </Link>
        )}
        {member && (
          <nav
            aria-label={t("Main navigation")}
            className="order-last w-full lg:order-none lg:w-auto"
          >
            <MenuItems />
          </nav>
        )}
        <div className="flex items-center gap-2">
          {!signedIn && <LanguageSwitch />}
          {signedIn && !member && (
            <Link href="/me" className="btn btn-ghost btn-sm">
              {t("Profile")}
            </Link>
          )}
          {signedIn ? <SignOutButton /> : <VisitorMenu />}
        </div>
      </div>
    </header>
  )
}
