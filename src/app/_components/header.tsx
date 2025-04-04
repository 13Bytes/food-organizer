import Link from "next/link";

import { Bars3Icon } from "@heroicons/react/24/outline";
import { SignInOutButton } from "./signInOutButton";

export function Header() {
    const MenuItems = () => <>
        <li><Link href={"/item1"}>Item 1</Link>
        </li>
    </>
    return (
        <div className="navbar bg-base-100 shadow-sm">
            <div className="navbar-start">
                <div className="dropdown">
                    <div tabIndex={0} role="button" className="btn btn-ghost lg:hidden">
                        <Bars3Icon className="h-7 w-7 text-primary" />
                    </div>
                    <ul
                        tabIndex={0}
                        className="menu menu-sm dropdown-content bg-base-100 rounded-box z-1 mt-3 w-52 p-2 shadow">
                        <MenuItems />
                    </ul>
                </div>
                <Link className="btn btn-ghost text-xl" href="/">FoodOrganizer</Link>
            </div>
            <div className="navbar-center hidden lg:flex">
                <ul className="menu menu-horizontal px-1">
                    <MenuItems />
                </ul>
            </div>
            <div className="navbar-end">
                <SignInOutButton />
            </div>
        </div>)
}