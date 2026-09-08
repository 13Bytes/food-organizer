# Copilot instructions for this repo

Purpose: equip AI agents to work productively in this Next.js + tRPC + Prisma app. Keep guidance concrete and codebase-specific.

## Big picture

- Stack: Next.js (app router, RSC + client) + React 19, tRPC v11, Prisma v6, Zod, Clerk auth, Redis Pub/Sub, DaisyUI/Tailwind, Vercel Blob.
- Multitenancy via Group. Clerk sessionClaims.metadata.groupId → injected to tRPC ctx as ctx.groupId. Every data access must be scoped by groupId.
  - See: `src/middleware.ts` (routing gates), `src/server/api/trpc.ts` (protectedProcedure), routers in `src/server/api/routers/*`.
- Data flow:
  - RSC prefetch: `src/trpc/server.ts` (createHydrationHelpers) → wrap pages with `<HydrateClient>`.
  - Client calls: `src/trpc/react.tsx` (createTRPCReact) using httpBatchStreamLink + httpSubscriptionLink.
  - Realtime-ish updates: Redis channels in `src/server/redis.ts` + tRPC invalidations.
- DB: `prisma/schema.prisma` (Group, Recipe, FoodItem, Meal, etc.), migrations in `prisma/migrations/`.

## Dev and build

- Install/run: `npm install`; `npm run dev`.
- Scripts (`package.json`): `dev`, `build`, `preview`, `start`, `check` (lint+tsc), `typecheck`, `lint[:fix]`, `format:*`.
- Prisma: `db:generate`, `db:migration`, `db:deploy`, `db:push`, `db:studio`. CI uses `vercel-build` (generate + migrate deploy + build).
- Env (validated in `src/env.js`): DATABASE_URL, REDIS_URL, Clerk keys, BLOB_READ_WRITE_TOKEN. Docker Compose runs MySQL and Redis; SQLite is not supported by this schema or its migrations.

## Conventions and patterns

- tRPC
  - Add routers in `src/server/api/routers/*` and register in `src/server/api/root.ts`.
  - Use `protectedProcedure` to enforce auth; rely on `ctx.groupId` everywhere. Always add a group filter: `where: { groupId: ctx.groupId }` or via relations (e.g., `{ recipe: { groupId: ctx.groupId } }`).
  - Validate inputs with Zod from `src/types/validators.ts` and common IDs from `src/types/generalZod.ts`.
- Forms
  - Use `useAppForm` and field components from `src/server/forms/forms.tsx` (dynamic fields in `src/app/_components/forms/*`).
  - Typical usage: `<form.AppField name="name">{(f) => <f.TextField label="Name" />}</form.AppField>` and `<form.AppForm><form.SubscribeButton label="Submit"/></form.AppForm>`.
- UI
  - Tailwind + DaisyUI in `src/styles/globals.css`. Follow class patterns in `src/app/_components/*`.
- Auth & routing
  - Public routes: `/`, `/sign-in(.*)`; onboarding allowed without groupId: `/group(.*)`, `/api/trpc/groups(.*)`; otherwise redirect (see `src/middleware.ts`).

## Code examples

- Server mutation (scoped + validated):
  ```ts
  export const exampleRouter = createTRPCRouter({
    upsert: protectedProcedure
      .input(z.object({ id: zId.optional(), name: z.string().min(1) }))
      .mutation(async ({ ctx, input }) =>
        ctx.db.example.upsert({
          where: { id: input.id ?? "_" },
          create: { name: input.name, groupId: ctx.groupId! },
          update: { name: input.name },
        }),
      ),
  })
  ```
- Client usage + invalidation:
  ```tsx
  const utils = api.useUtils()
  const mutate = api.recipes.updateRecipe.useMutation({
    onSettled: () => void utils.recipes.invalidate(),
  })
  ```
- RSC prefetch in a page:
  ```tsx
  const { userId } = await auth()
  const me = userId ? await api.users.getMe() : undefined
  return <HydrateClient>...</HydrateClient>
  ```

## Integrations

- Clerk: context in `src/server/api/trpc.ts`; provider in `src/app/layout.tsx`; server auth in pages (e.g., `src/app/page.tsx`).
- Redis Pub/Sub channels: `itemsLeftToBuy`, `recentlyBought`, `customListItem` in `src/server/redis.ts` (strict Zod schemas).
- Cron: `vercel.json` schedules `/api/cron` (whitelisted in middleware).
- Images: EditorJS image uploads via Vercel Blob in `src/app/_components/editor.tsx` (needs BLOB_READ_WRITE_TOKEN).

## Gotchas

- Always scope DB access by group. Missing filters can leak tenant data.
- Keep Prisma postinstall (`prisma generate`) to avoid missing client in CI.

If something’s unclear (DB mode, real-time flow, or form usage), describe your change and I’ll clarify quickly.
