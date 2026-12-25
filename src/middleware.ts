import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server"
import { NextResponse } from "next/server"
import { getUserGroupId } from "~/server/membership"

const isPublicRoute = createRouteMatcher(["/", "/sign-in(.*)"])
const isOnboardingRoute = createRouteMatcher([
  "/me",
  "/group(.*)",
  "/api/trpc/groups(.*)",
])
const isApiRoute = createRouteMatcher(["/api/trpc(.*)"])
const isPublicCronRoute = createRouteMatcher(["/api/cron"])
const isBlobUploadRoute = createRouteMatcher(["/api/images/upload"])

export default clerkMiddleware(async (auth, req) => {
  if (isPublicCronRoute(req) || isBlobUploadRoute(req)) {
    // Cron verifies its secret; Blob verifies signed callbacks and token-generation membership.
    return NextResponse.next()
  }

  const { userId, redirectToSignIn } = await auth()
  if (!userId) {
    return isPublicRoute(req)
      ? NextResponse.next()
      : redirectToSignIn({ returnBackUrl: req.url })
  }

  const scoped =
    /^\/h\/(c[a-z0-9]+)(\/(?:recipes|calendar|shopping|ingredients|group|me)(?:\/.*)?|\/?)$/.exec(
      req.nextUrl.pathname,
    )
  if (scoped) {
    const groupId = await getUserGroupId(userId, scoped[1])
    if (!groupId)
      return NextResponse.redirect(new URL("/group?access=denied", req.url))
    const url = req.nextUrl.clone()
    url.pathname = scoped[2] ?? "/"
    const headers = new Headers(req.headers)
    headers.set("x-household", groupId)
    return NextResponse.rewrite(url, { request: { headers } })
  }
  // tRPC enforces membership per procedure. Onboarding must work without it.
  if (isApiRoute(req) || isOnboardingRoute(req)) return NextResponse.next()
  if (!(await getUserGroupId(userId))) {
    return NextResponse.redirect(new URL("/group", req.url))
  }
  return NextResponse.next()
})

export const config = {
  runtime: "nodejs",
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)|robots.txt).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
}
