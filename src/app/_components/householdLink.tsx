"use client"
import Link from "next/link"
import { createContext, useContext, type ComponentProps } from "react"
const Household = createContext<string | null>(null)
export function HouseholdProvider({
  value,
  children,
}: {
  value: string | null
  children: React.ReactNode
}) {
  return <Household.Provider value={value}>{children}</Household.Provider>
}
export function useHouseholdId() {
  return useContext(Household)
}
export function useHouseholdPath() {
  const id = useContext(Household)
  return (path: string) =>
    id && /^\/(?:$|recipes|group|me|calendar|shopping|ingredients)/.test(path)
      ? "/h/" + id + path
      : path
}
export default function HouseholdLink({
  href,
  ...props
}: ComponentProps<typeof Link>) {
  const scoped = useHouseholdPath()
  return (
    <Link {...props} href={typeof href === "string" ? scoped(href) : href} />
  )
}
