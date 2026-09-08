import Link from "next/link";
import { Bars3Icon } from "@heroicons/react/24/outline";
import { SignInOutButton } from "./signInOutButton";
import { MenuItems } from "./headerMenuItems";

export function Header() {
  return <header className="w-full border-b border-base-300 bg-base-100">
    <div className="navbar mx-auto max-w-7xl gap-1 px-2 sm:px-4">
      <div className="flex flex-1 items-center">
        <details className="dropdown md:hidden">
          <summary className="btn btn-ghost list-none px-2" aria-label="Open navigation menu"><Bars3Icon className="h-6 w-6" aria-hidden="true" /></summary>
          <nav aria-label="Mobile navigation" className="dropdown-content rounded-box z-30 mt-3 w-56 border border-base-300 bg-base-100 p-2 shadow-lg"><ul className="menu w-full"><MenuItems /></ul></nav>
        </details>
        <Link className="rounded px-2 py-3 text-base font-bold sm:text-xl" href="/">Food Organizer</Link>
      </div>
      <nav aria-label="Main navigation" className="hidden md:block"><ul className="menu menu-horizontal px-1"><MenuItems /></ul></nav>
      <div className="flex justify-end"><SignInOutButton /></div>
    </div>
  </header>;
}
