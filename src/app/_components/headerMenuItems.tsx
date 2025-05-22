"use client"
import Link, { type LinkProps } from "next/link";
import { usePathname } from "next/navigation";

export function MenuItems() {
    const path = usePathname()

    const links: [string, string][] = [
        ["/calendar", "Plan"],
        ["/shopping", "Shopping-List"],
        ["/recipes", "Recipes"],
        ["/ingredients", "Ingredients"],
        ["/group", "Your Group"]
    ]

    return <>
        {links.map(([href, title]) => (
            <li key={title}>
                <Link href={href} className={path.startsWith(href) ? "font-semibold" : ""}>{title}</Link>
            </li>
        ))}
    </>
}