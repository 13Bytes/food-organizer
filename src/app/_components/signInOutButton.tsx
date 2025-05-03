import Link from "next/link";
import { SignOutButton } from "./singOutButton";
import { auth } from '@clerk/nextjs/server'
import { env } from "process";

export async function SignInOutButton() {
  const { userId } = await auth()
  if (!userId) {
    return (
      <Link
        href={`${env.NEXT_PUBLIC_CLERK_SIGN_IN_URL}`}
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