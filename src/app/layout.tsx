import { getI18n } from "~/i18n/server"
import "~/styles/globals.css"
import { deDE } from "@clerk/localizations"
import { LocaleProvider } from "~/i18n/client"

import { type Metadata } from "next"
import { TRPCReactProvider } from "~/trpc/react"
import { Header } from "./_components/header"
import { SpeedInsights } from "@vercel/speed-insights/next"
import { auth } from "@clerk/nextjs/server"
import { HouseholdProvider } from "./_components/householdLink"
import { headers } from "next/headers"
import { getUserGroupId } from "~/server/membership"
import { ClerkProvider } from "@clerk/nextjs"
import { Analytics } from "@vercel/analytics/next"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return {
    title: "Food Organizer",
    description: t(
      "Save household recipes, plan meals, and shop from a shared ingredient list.",
    ),
    authors: [{ name: "13 Bytes", url: "https://13bytes.de" }],
    icons: [{ rel: "icon", url: "/favicon.ico" }],
  }
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const { locale, t } = await getI18n()

  const localization = locale === "de" ? deDE : undefined
  const { userId } = await auth()
  const groupId = userId
    ? await getUserGroupId(userId, (await headers()).get("x-household"))
    : null
  return (
    <html lang={locale}>
      <body>
        <SpeedInsights />
        <ClerkProvider
          appearance={{
            variables: { colorPrimary: "#11675c", borderRadius: "0.75rem" },
          }}
          localization={{
            ...localization,
            signIn: {
              ...localization?.signIn,
              start: {
                ...localization?.signIn?.start,
                title: t("Sign in to Food Organizer"),
                titleCombined: t("Continue to Food Organizer"),
                subtitle: "",
                subtitleCombined: "",
              },
            },
          }}
        >
          <LocaleProvider locale={locale}>
            <TRPCReactProvider groupId={groupId}>
              <HouseholdProvider value={groupId}>
                <div className="flex min-h-screen w-full flex-col">
                  <a href="#main-content" className="skip-link">
                    {t("Skip to content")}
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
              </HouseholdProvider>
            </TRPCReactProvider>
          </LocaleProvider>
        </ClerkProvider>
      </body>
    </html>
  )
}
