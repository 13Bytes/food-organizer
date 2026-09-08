import { afterEach, describe, expect, it, vi } from "vitest"
vi.mock("~/env", () => ({ env: {} }))
import { createSmsSender } from "~/server/sms"

const credentials = { username: "test-user", password: "test-password" }
const recipient = "+49123456789"
afterEach(() => vi.useRealTimers())

describe("SMS transport", () => {
  it("awaits provider acceptance and supplies an encoded request", async () => {
    const fetcher = vi.fn<typeof fetch>(async () =>
      Response.json({ id: "sms-1", status: "created" }),
    )
    expect(
      await createSmsSender(credentials, fetcher)(recipient, "Soup & bread"),
    ).toEqual({ status: "sent", providerId: "sms-1" })
    const options = fetcher.mock.calls[0]?.[1]
    expect(options?.body?.toString()).toContain("message=Soup+%26+bread")
    expect(options?.signal).toBeInstanceOf(AbortSignal)
  })
  it("does not contact the provider without credentials or for empty/invalid input", async () => {
    const fetcher = vi.fn<typeof fetch>()
    expect((await createSmsSender({}, fetcher)(recipient, "Meal")).status).toBe(
      "skipped",
    )
    expect(
      (await createSmsSender(credentials, fetcher)(recipient, " ")).status,
    ).toBe("skipped")
    expect(
      (await createSmsSender(credentials, fetcher)("invalid", "Meal")).status,
    ).toBe("failed")
    expect(fetcher).not.toHaveBeenCalled()
  })
  it.each([400, 401, 403, 429])(
    "records HTTP %s as a rejection without storing response content",
    async (status) => {
      const fetcher = vi.fn<typeof fetch>(
        async () => new Response("private phone and credentials", { status }),
      )
      const result = await createSmsSender(credentials, fetcher)(
        recipient,
        "Meal",
      )
      expect(result).toMatchObject({
        status: "failed",
        retryable: status === 429,
      })
      expect(JSON.stringify(result)).not.toContain("private")
    },
  )
  it.each([408, 500, 502])("treats HTTP %s as uncertain", async (status) => {
    const fetcher = vi.fn<typeof fetch>(
      async () => new Response("uncertain", { status }),
    )
    expect(
      (await createSmsSender(credentials, fetcher)(recipient, "Meal")).status,
    ).toBe("unknown")
  })
  it("treats an unreadable success response as uncertain", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => new Response("bad JSON"))
    expect(
      (await createSmsSender(credentials, fetcher)(recipient, "Meal")).status,
    ).toBe("unknown")
  })
  it("aborts timed-out requests and reports an uncertain outcome", async () => {
    vi.useFakeTimers()
    const fetcher = vi.fn<typeof fetch>(
      (_url, options) =>
        new Promise((_resolve, reject) => {
          options?.signal?.addEventListener("abort", () =>
            reject(new Error("aborted")),
          )
        }),
    )
    const pending = createSmsSender(
      { ...credentials, timeoutMs: 100 },
      fetcher,
    )(recipient, "Meal")
    await vi.advanceTimersByTimeAsync(101)
    expect((await pending).status).toBe("unknown")
  })
})
