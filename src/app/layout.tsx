import "~/styles/globals.css";

import { type Metadata } from "next";
import { SessionProvider } from "next-auth/react"
import { TRPCReactProvider } from "~/trpc/react";
import { Header } from "./_components/header";
import { SpeedInsights } from "@vercel/speed-insights/next"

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
        <TRPCReactProvider>
          <SessionProvider>
            <main className="flex w-full h-fit flex-col items-center justify-center">
              <Header />
              <div className="flex-col w-full grow px-4 py-4">
                {children}
              </div>
            </main>
          </SessionProvider>
        </TRPCReactProvider>
      </body>
    </html>
  );
}
