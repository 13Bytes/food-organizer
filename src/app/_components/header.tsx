import { getI18n } from "~/i18n/server"
import { LanguageSwitch } from "~/i18n/client"
import Link from "~/app/_components/householdLink"
import Image from "next/image"
import { HouseholdSwitcher } from "./households"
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
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-3 px-3 sm:px-8">
        <Link
          href="/"
          aria-label={`Food Organizer · ${t("Home")}`}
          className="flex shrink-0 items-center gap-2 py-3 text-sm leading-tight font-bold tracking-tight sm:py-5 sm:text-xl"
        >
          <Image src="/food-organizer.svg" width={36} height={36} alt="" />
          <span className="hidden min-[360px]:inline">
            Food <br className="sm:hidden" />
            Organizer
          </span>
        </Link>
        {member && (
          <nav
            aria-label={t("Main navigation")}
            className="border-base-300 order-last w-full border-t py-1 lg:order-none lg:w-auto lg:border-0 lg:py-0"
          >
            <MenuItems />
          </nav>
        )}
        <div className="flex min-w-0 flex-1 items-center justify-end gap-2 sm:flex-none sm:gap-4">
          {member && <HouseholdSwitcher />}
          {!signedIn && <LanguageSwitch />}
          {signedIn && !member && (
            <Link href="/me" className="btn btn-ghost btn-sm">
              {t("Profile")}
            </Link>
          )}
          {!signedIn && <VisitorMenu />}
        </div>
      </div>
    </header>
  )
}
