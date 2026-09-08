"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function MenuItems() {
  const path = usePathname();
  const links = [["/calendar", "Meal plan"], ["/shopping", "Shopping"], ["/recipes", "Recipes"], ["/ingredients", "Ingredients"], ["/group", "Household"]] as const;
  return <>{links.map(([href, title]) => {
    const active = path === href || path.startsWith(`${href}/`);
    return <li key={href}><Link href={href} aria-current={active ? "page" : undefined} className={active ? "bg-base-200 font-semibold" : ""} onClick={event => event.currentTarget.closest("details")?.removeAttribute("open")}>{title}</Link></li>;
  })}</>;
}
