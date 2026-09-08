import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'

const isPublicRoute = createRouteMatcher(['/', '/sign-in(.*)'])
const isOnboardingRoute = createRouteMatcher(['/group(.*)', '/api/trpc/groups(.*)'])
const isApiRoute = createRouteMatcher(['/api/trpc(.*)'])
const isPublicCronRoute = createRouteMatcher(['/api/cron'])
const isBlobUploadRoute = createRouteMatcher(['/api/images/upload'])

export default clerkMiddleware(async (auth, req) => {
  if (isPublicCronRoute(req) || isBlobUploadRoute(req)) {
    // Cron verifies its secret; Blob verifies signed callbacks and token-generation membership.
    return NextResponse.next()
  }

  const { userId, sessionClaims, redirectToSignIn } = await auth()

  // tRPC checks current database membership, including onboarding recovery.
  if (userId && isApiRoute(req)) {
    return NextResponse.next()
  }

  // Session metadata is a navigation hint only; tenant APIs verify membership.
  if (userId && !!(sessionClaims?.metadata?.groupId)) {
    return NextResponse.next()
  }

  // user is currently joining a group, allow onboarding-related routes
  if (userId && isOnboardingRoute(req)) {
    return NextResponse.next()
  }

  // user is not logged in
  if (!userId && !isPublicRoute(req)) {
    return redirectToSignIn({ returnBackUrl: req.url })
  }

  // user is logged in and trying to access something other than the onboarding page
  if (userId && !sessionClaims?.metadata?.groupId) {
    console.log("middleware: redirect user to onboarding")
    const defineGroupUrl = new URL('/group', req.url)
    return NextResponse.redirect(defineGroupUrl)
  }
})

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)|robots.txt).*)',
    // Always run for API routes
    '/(api|trpc)(.*)',
  ],
}