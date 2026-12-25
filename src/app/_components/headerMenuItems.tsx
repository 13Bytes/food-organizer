"use client"
import { useI18n } from "~/i18n/client"
import {
  BookOpen,
  CalendarDays,
  Carrot,
  ShoppingBasket,
  UserRound,
} from "lucide-react"
import Link from "~/app/_components/householdLink"
import { usePathname } from "next/navigation"

const links = [
  ["/recipes", "Recipes", BookOpen, "Recipes"],
  ["/calendar", "Meal plan", CalendarDays, "Plan"],
  ["/shopping", "Shopping", ShoppingBasket, "Shop"],
  ["/ingredients", "Ingredients", Carrot, "Ingredients"],
  ["/me", "Profile", UserRound, "Profile"],
] as const

export function MenuItems() {
  const { t } = useI18n()

  const path = usePathname().replace(/^\/h\/[^/]+/, "") || "/"
  return (
    <ul className="grid grid-cols-5 lg:flex lg:gap-1">
      {links.map(([href, title, Icon, short]) => {
        const active =
          path === href ||
          path.startsWith(href + "/") ||
          (href === "/me" && (path === "/group" || path.startsWith("/group/")))
        return (
          <li key={href}>
            <Link
              href={href}
              aria-label={t(title)}
              aria-current={active ? "page" : undefined}
              className="hover:bg-base-200 aria-[current=page]:bg-primary/10 aria-[current=page]:text-primary flex flex-col items-center gap-1 rounded-xl py-2 text-[clamp(.625rem,2.7vw,.875rem)] font-semibold lg:flex-row lg:gap-2 lg:px-2 xl:px-3"
            >
              <Icon size={19} aria-hidden />
              <span className="sm:hidden">{t(short)}</span>
              <span className="hidden sm:inline">{t(title)}</span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

export function VisitorMenu() {
  const { t } = useI18n()

  const path = usePathname().replace(/^\/h\/[^/]+/, "") || "/"
  if (path.startsWith("/sign-in"))
    return (
      <Link
        href="/"
        className="text-primary text-sm font-semibold hover:underline"
      >
        {t("Home")}
      </Link>
    )
  return (
    <div className="flex items-center gap-6">
      <Link
        href="/sign-in?redirect_url=%2F"
        className="btn btn-outline btn-primary rounded-xl"
      >
        {t("Sign in")}
      </Link>
    </div>
  )
}
