import "~/styles/globals.css"

import { type Metadata } from "next"
import { TRPCReactProvider } from "~/trpc/react"
import { Header } from "./_components/header"
import { SpeedInsights } from "@vercel/speed-insights/next"
import { auth } from "@clerk/nextjs/server"
import { getUserGroupId } from "~/server/membership"
import { ClerkProvider } from "@clerk/nextjs"
import { Analytics } from "@vercel/analytics/next"

export const metadata: Metadata = {
  title: "Food Organizer",
  description:
    "Save household recipes, plan meals, and shop from a shared ingredient list.",
  authors: [{ name: "13 Bytes", url: "https://13bytes.de" }],
  icons: [{ rel: "icon", url: "/favicon.ico" }],
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const { userId } = await auth()
  const groupId = userId ? await getUserGroupId(userId) : null
  return (
    <html lang="en">
      <body>
        <SpeedInsights />
        <ClerkProvider
          appearance={{
            variables: { colorPrimary: "#11675c", borderRadius: "0.75rem" },
          }}
          localization={{
            signIn: {
              start: {
                title: "Sign in to Food Organizer",
                titleCombined: "Continue to Food Organizer",
                subtitle: "",
                subtitleCombined: "",
              },
            },
          }}
        >
          <TRPCReactProvider groupId={groupId}>
            <div className="flex min-h-screen w-full flex-col">
              <a href="#main-content" className="skip-link">
                Skip to content
              </a>
              <Header signedIn={!!userId} member={!!groupId} />
              <main
                id="main-content"
                className="w-full grow py-4"
                tabIndex={-1}
              >
                {children}
                <Analytics />
              </main>
            </div>
          </TRPCReactProvider>
        </ClerkProvider>
      </body>
    </html>
  )
}
