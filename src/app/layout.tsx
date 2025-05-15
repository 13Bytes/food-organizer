import "~/styles/globals.css";

import { type Metadata } from "next";
import { TRPCReactProvider } from "~/trpc/react";
import { Header } from "./_components/header";
import { SpeedInsights } from "@vercel/speed-insights/next"
import { ClerkProvider } from '@clerk/nextjs'
import { Analytics } from "@vercel/analytics/next"

export const metadata: Metadata = {
  title: "FoodOrganizer",
  description: "Manage your recipes and shopping lists",
  authors: [{ name: "13 Bytes", url: "https://13bytes.de" }],
  icons: [{ rel: "icon", url: "/favicon.ico" }],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <SpeedInsights />
        <ClerkProvider>
          <TRPCReactProvider>
            <main className="flex w-full h-fit flex-col items-center justify-center">
              <Header />
              <div className="flex-col w-full grow py-4">
                {children}
                <Analytics />
              </div>
            </main>
        </TRPCReactProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
