import Link from "next/link";
import { auth } from "~/server/auth";
import { SignOutButton } from "./singOutButton";

export async function SignInOutButton() {
    const session = await auth()
    if (!session) {
        return (
            <Link
                href="/api/auth/signin"
                className="btn"
            >
                Sign in
            </Link>
        )
    }
    else {
        return (
            <SignOutButton />
        );
    }
}