"use client"
// entrypoint to consume tRPC API
import { QueryClientProvider } from "@tanstack/react-query"
import {
  httpBatchStreamLink,
  httpSubscriptionLink,
  loggerLink,
  splitLink,
} from "@trpc/client"
import { createTRPCReact } from "@trpc/react-query"
import { type inferRouterInputs, type inferRouterOutputs } from "@trpc/server"
import { useState } from "react"
import { useAuth } from "@clerk/nextjs"
import SuperJSON from "superjson"

import { type AppRouter } from "~/server/api/root"
import { createQueryClient } from "./query-client"

export const api = createTRPCReact<AppRouter>()

/**
 * Inference helper for inputs.
 *
 * @example type HelloInput = RouterInputs['example']['hello']
 */
export type RouterInputs = inferRouterInputs<AppRouter>

/**
 * Inference helper for outputs.
 *
 * @example type HelloOutput = RouterOutputs['example']['hello']
 */
export type RouterOutputs = inferRouterOutputs<AppRouter>

export function TRPCReactProvider(props: {
  children: React.ReactNode
  groupId: string | null
}) {
  const { userId } = useAuth()
  const scope = `${userId ?? "guest"}:${props.groupId ?? "none"}`
  return (
    <ScopedTRPCProvider key={scope} scope={scope} groupId={props.groupId}>
      {props.children}
    </ScopedTRPCProvider>
  )
}

function ScopedTRPCProvider(props: {
  children: React.ReactNode
  scope: string
  groupId: string | null
}) {
  const [queryClient] = useState(createQueryClient)

  const [trpcClient] = useState(() =>
    api.createClient({
      links: [
        loggerLink({
          enabled: (op) =>
            process.env.NODE_ENV === "development" ||
            (op.direction === "down" && op.result instanceof Error),
        }),
        splitLink({
          condition: (op) => op.type === "subscription",
          true: httpSubscriptionLink({
            transformer: SuperJSON,
            url:
              getBaseUrl() +
              "/api/trpc" +
              (props.groupId
                ? "?household=" + encodeURIComponent(props.groupId)
                : ""),
          }),
          false: httpBatchStreamLink({
            transformer: SuperJSON,
            url:
              getBaseUrl() +
              "/api/trpc" +
              (props.groupId
                ? "?household=" + encodeURIComponent(props.groupId)
                : ""),
            headers: () => {
              const headers = new Headers()
              headers.set("x-trpc-source", "nextjs-react")
              return headers
            },
          }),
        }),
      ],
    }),
  )

  return (
    <QueryClientProvider client={queryClient}>
      <api.Provider client={trpcClient} queryClient={queryClient}>
        {props.children}
      </api.Provider>
    </QueryClientProvider>
  )
}

function getBaseUrl() {
  if (typeof window !== "undefined") return window.location.origin
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`
  return `http://localhost:${process.env.PORT ?? 3000}`
}
