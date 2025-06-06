import Link from "next/link";
import { SignOutButton } from "./singOutButton";
import { auth } from '@clerk/nextjs/server'
import { env } from "~/env";

export async function SignInOutButton() {
  const { userId } = await auth()
  if (!userId) {
    return (
      <Link
        href={{ pathname: '/sign-in', query: { redirect_url: '/' } }}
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