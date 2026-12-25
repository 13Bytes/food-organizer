import { NextRequest } from "next/server"
import { expect, it, vi } from "vitest"
import middleware from "~/middleware"

const { findUnique } = vi.hoisted(() => ({ findUnique: vi.fn() }))
vi.mock("~/server/db", () => ({
  db: { user: { findUnique }, groupMembership: { findUnique } },
}))
vi.mock("@clerk/nextjs/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@clerk/nextjs/server")>()),
  clerkMiddleware: (handler: unknown) => handler,
}))

async function visit(path: string, claimedGroup?: string) {
  const route = middleware as unknown as (
    auth: () => Promise<unknown>,
    request: NextRequest,
  ) => Promise<Response>
  return route(
    async () => ({
      userId: "user_test",
      sessionClaims: { metadata: { groupId: claimedGroup } },
    }),
    new NextRequest("http://localhost:3000" + path),
  )
}

it("lets a saved household member open recipes without a Clerk group claim", async () => {
  findUnique.mockResolvedValue({ groupId: "current" })
  const response = await visit("/recipes")
  expect(response.headers.get("x-middleware-next")).toBe("1")
  expect(findUnique).toHaveBeenCalledWith({
    where: { id: "user_test" },
    select: { groupId: true },
  })
})

it("redirects a former member even with a stale claim and leaves onboarding reachable", async () => {
  findUnique.mockResolvedValue({ groupId: null })
  const response = await visit("/recipes", "previous")
  expect(response.headers.get("location")).toBe("http://localhost:3000/group")
  expect((await visit("/me")).headers.get("x-middleware-next")).toBe("1")
  expect((await visit("/group")).headers.get("x-middleware-next")).toBe("1")
})

it("binds a rewritten page to the requested membership and rejects stale links", async () => {
  const groupId = "caaaaaaaaaaaaaaaaaaaaaaaa"
  findUnique.mockResolvedValue({ groupId })
  const response = await visit("/h/" + groupId + "/recipes?filter=fast")
  expect(response.headers.get("x-middleware-rewrite")).toBe(
    "http://localhost:3000/recipes?filter=fast",
  )
  expect(response.headers.get("x-middleware-request-x-household")).toBe(groupId)
  findUnique.mockResolvedValue(null)
  expect(
    (await visit("/h/" + groupId + "/recipes")).headers.get("location"),
  ).toContain("/group?access=denied")
})
