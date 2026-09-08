import { beforeEach, describe, expect, it, vi } from "vitest"
import type { NextRequest } from "next/server"

const mocks = vi.hoisted(() => ({
  env: {
    CRON_SECRET: "cron-test-secret" as string | undefined,
    NODE_ENV: "production",
  },
  run: vi.fn(),
}))
vi.mock("~/env", () => ({ env: mocks.env }))
vi.mock("~/server/db", () => ({ db: {} }))
vi.mock("~/server/sms", () => ({ sendSMS: vi.fn() }))
vi.mock("~/server/services/reminders", () => ({ runMealReminders: mocks.run }))
import { GET } from "~/app/api/cron/route"

const request = (authorization?: string) =>
  new Request("https://example.test/api/cron", {
    headers: authorization ? { authorization } : {},
  }) as NextRequest

beforeEach(() => {
  mocks.env.CRON_SECRET = "cron-test-secret"
  mocks.env.NODE_ENV = "production"
  mocks.run.mockReset()
})

describe("cron route", () => {
  it("rejects missing/wrong authorization and an unconfigured secret", async () => {
    expect((await GET(request())).status).toBe(401)
    expect((await GET(request("Bearer wrong"))).status).toBe(401)
    mocks.env.CRON_SECRET = undefined
    expect((await GET(request("Bearer undefined"))).status).toBe(401)
    mocks.env.CRON_SECRET = " "
    expect((await GET(request("Bearer  "))).status).toBe(401)
    expect(mocks.run).not.toHaveBeenCalled()
  })
  it("skips nonproduction without reading or returning recipients", async () => {
    mocks.env.NODE_ENV = "development"
    const response = await GET(request("Bearer cron-test-secret"))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      success: true,
      skipped: "SMS sending is disabled outside production.",
    })
    expect(mocks.run).not.toHaveBeenCalled()
  })
  it("reports delivery failures to the scheduler", async () => {
    mocks.run.mockResolvedValue({
      sent: 0,
      failed: 1,
      unknown: 0,
      skipped: 0,
      alreadyClaimed: 0,
      emptyGroups: 0,
    })
    const response = await GET(request("Bearer cron-test-secret"))
    expect(response.status).toBe(502)
    expect(await response.json()).toMatchObject({ success: false, failed: 1 })
  })
  it("does not expose database errors or credentials", async () => {
    mocks.run.mockRejectedValue(new Error("mysql://secret:password@host"))
    const response = await GET(request("Bearer cron-test-secret"))
    expect(response.status).toBe(500)
    expect(await response.text()).not.toContain("password")
  })
})
