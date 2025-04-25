import { auth } from './server/auth';

export default auth((req) => {
  if (!req.auth && req.nextUrl.pathname !== "/api/auth/signin") {
    const newUrl = new URL("/api/auth/signin", req.nextUrl.origin)
    return Response.redirect(newUrl)
  }
  else if (!!req.auth && !req.auth.user.groupId && !req.nextUrl.pathname.startsWith("/group")) {
    const newUrl = new URL("/group", req.nextUrl.origin)
    return Response.redirect(newUrl)
  }
})

export const config = {
    matcher: '/((?!api|_next|public|favicon.ico|sitemap.xml|robots.txt|images).*)',
}