"use client"

import { useAuth } from "@clerk/nextjs";
import { env } from "~/env";
import { useClerk } from '@clerk/nextjs'


export function SignOutButton() {
  const { isLoaded, isSignedIn, userId, sessionId, getToken } = useAuth()
  const { signOut } = useClerk()

    const handleSignOut = async () => {
      await signOut()
    }

    return (
        <button
            onClick={handleSignOut}
        className="btn rounded"
        >
            Sign out
        </button>
    );
}