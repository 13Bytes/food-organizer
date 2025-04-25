"use client"

import { signOut } from "next-auth/react";
import { env } from "~/env";


export function SignOutButton() {
    const handleSignOut = async () => {
        await signOut()
        if (env.NEXT_PUBLIC_AUTH_LOGTO_ISSUER) {
            window.location.href = `${env.NEXT_PUBLIC_AUTH_LOGTO_ISSUER}/session/end`;
        }
    }
    return (
        <button
            onClick={handleSignOut}
            className="btn"
        >
            Sign out
        </button>
    );
}