import Link from "next/link";
import { SignOutButton } from "./singOutButton";
import { auth } from "@clerk/nextjs/server";

export async function SignInOutButton() {
  const { userId } = await auth();
  return userId ? <SignOutButton /> : <Link href="/sign-in?redirect_url=%2F" className="btn btn-sm sm:btn-md">Sign in</Link>;
}
