"use client"
import {
  BookOpen,
  CalendarDays,
  Carrot,
  ShoppingBasket,
  Users,
} from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"

const links = [
  ["/recipes", "Recipes", BookOpen, "Recipes"],
  ["/calendar", "Meal plan", CalendarDays, "Plan"],
  ["/shopping", "Shopping", ShoppingBasket, "Shop"],
  ["/ingredients", "Ingredients", Carrot, "Ingredients"],
  ["/group", "Household", Users, "Household"],
] as const

export function MenuItems() {
  const path = usePathname()
  return (
    <ul className="grid grid-cols-5 pb-2 lg:flex lg:gap-1 lg:pb-0">
      {links.map(([href, title, Icon, short]) => {
        const active =
          path === href ||
          path.startsWith(href + "/") ||
          (href === "/group" && path === "/me")
        return (
          <li key={href}>
            <Link
              href={href}
              aria-label={title}
              aria-current={active ? "page" : undefined}
              className="hover:bg-base-200 aria-[current=page]:bg-primary/10 aria-[current=page]:text-primary flex flex-col items-center gap-1 rounded-xl py-2 text-[clamp(.625rem,2.7vw,.875rem)] font-semibold lg:flex-row lg:gap-2 lg:px-3"
            >
              <Icon size={19} aria-hidden />
              <span className="sm:hidden">{short}</span>
              <span className="hidden sm:inline">{title}</span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

export function VisitorMenu() {
  const path = usePathname()
  if (path.startsWith("/sign-in"))
    return (
      <Link
        href="/"
        className="text-primary text-sm font-semibold hover:underline"
      >
        Home
      </Link>
    )
  return (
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
  )
}
