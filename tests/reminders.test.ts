import type { PrismaClient } from "@prisma/client"
import { describe, expect, it, vi } from "vitest"
import {
  buildReminderMessage,
  runMealReminders,
} from "~/server/services/reminders"
import type { SmsResult } from "~/server/sms"

const now = new Date("2026-09-05T09:00:00Z")
const meal = {
  datetime: new Date("2026-09-05T16:30:00Z"),
  servings: 2,
  recipe: { name: "Pasta" },
}
type Claim = {
  id: string
  userId: string
  groupId: string
  localDate: string
  status: string
  attemptedAt: Date
}

function fixture(meals = [meal]) {
  const records = new Map<string, Claim>()
  const group = {
    id: "group-a",
    timeZone: "Europe/Berlin",
    name: "Family",
    memberships: [{ user: { id: "user-a", phoneNumber: "+49123456789" } }],
  }
  const delegates = {
    group: { findMany: vi.fn(async () => [group]) },
    meal: { findMany: vi.fn(async () => meals) },
    reminderDelivery: {
      create: vi.fn(async ({ data }: { data: Omit<Claim, "id"> }) => {
        const key = `${data.userId}/${data.localDate}`
        if (records.has(key))
          throw Object.assign(new Error("Unique constraint"), { code: "P2002" })
        const record = { ...data, id: `delivery-${records.size}` }
        records.set(key, record)
        return { id: record.id }
      }),
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: {
            id?: string
            groupId: string
            status: string
            attemptedAt?: { lt: Date }
          }
          data: { status: string }
        }) => {
          let count = 0
          for (const record of records.values()) {
            if (
              record.groupId !== where.groupId ||
              record.status !== where.status ||
              (where.id && record.id !== where.id) ||
              (where.attemptedAt && record.attemptedAt >= where.attemptedAt.lt)
            )
              continue
            Object.assign(record, data)
            count++
          }
          return { count }
        },
      ),
    },
  }
  const db = delegates as unknown as Pick<
    PrismaClient,
    "group" | "meal" | "reminderDelivery"
  >
  const send = vi.fn<(_: string, __: string) => Promise<SmsResult>>(
    async () => ({ status: "sent", providerId: "provider-a" }),
  )
  return { db, delegates, records, send }
}

describe("meal reminders", () => {
  it("skips header-only messages, old meals, and tomorrow's meals", async () => {
    const f = fixture([])
    expect((await runMealReminders(f.db, f.send, now)).emptyGroups).toBe(1)
    expect(f.send).not.toHaveBeenCalled()
    expect(f.delegates.reminderDelivery.create).not.toHaveBeenCalled()
    expect(
      buildReminderMessage(
        [
          { ...meal, datetime: new Date("2026-09-05T06:00:00Z") },
          { ...meal, datetime: new Date("2026-09-05T23:00:00Z") },
        ],
        now,
        "Europe/Berlin",
      ),
    ).toBeNull()
  })

  it("uses household dates, time, preference filtering, and scoped exclusive day boundaries", async () => {
    const f = fixture()
    await runMealReminders(f.db, f.send, now)
    expect(f.send).toHaveBeenCalledWith(
      "+49123456789",
      "Family · FoodManager daily update:\n- 18:30: Pasta (2 servings)",
    )
    expect(f.delegates.group.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          memberships: {
            some: {
              remindersEnabled: true,
              user: { phoneNumber: { not: null } },
            },
          },
        },
      }),
    )
    expect(f.delegates.meal.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          groupId: "group-a",
          recipe: { groupId: "group-a" },
          datetime: {
            gte: new Date("2026-09-04T22:00:00Z"),
            lt: new Date("2026-09-05T22:00:00Z"),
          },
        },
      }),
    )
  })

  it("claims once across concurrent runs and subsequent repeats", async () => {
    const f = fixture()
    const results = await Promise.all([
      runMealReminders(f.db, f.send, now),
      runMealReminders(f.db, f.send, now),
    ])
    expect(f.send).toHaveBeenCalledTimes(1)
    expect(
      results.reduce((sum, result) => sum + result.alreadyClaimed, 0),
    ).toBe(1)
    expect((await runMealReminders(f.db, f.send, now)).alreadyClaimed).toBe(1)
    expect(f.send).toHaveBeenCalledTimes(1)
  })

  it("does not retry ambiguous outcomes, even on the next cron call", async () => {
    const f = fixture()
    f.send.mockResolvedValue({
      status: "unknown",
      error: "Network interrupted",
    })
    expect((await runMealReminders(f.db, f.send, now)).unknown).toBe(1)
    await runMealReminders(f.db, f.send, now)
    expect(f.send).toHaveBeenCalledTimes(1)
    expect([...f.records.values()][0]?.status).toBe("unknown")
  })

  it("retries definitive retryable failures only once under the same claim", async () => {
    const f = fixture()
    f.send.mockResolvedValue({
      status: "failed",
      error: "Rate limited",
      retryable: true,
    })
    expect((await runMealReminders(f.db, f.send, now)).failed).toBe(1)
    await runMealReminders(f.db, f.send, now)
    expect(f.send).toHaveBeenCalledTimes(2)
    expect([...f.records.values()][0]?.status).toBe("failed")
  })

  it("records missing credentials as skipped and thrown sends as unknown", async () => {
    const skipped = fixture()
    skipped.send.mockResolvedValue({
      status: "skipped",
      error: "Missing credentials",
    })
    expect(
      (await runMealReminders(skipped.db, skipped.send, now)).skipped,
    ).toBe(1)
    const failed = fixture()
    failed.send.mockRejectedValue(
      new Error("sensitive error must not be recorded"),
    )
    expect((await runMealReminders(failed.db, failed.send, now)).unknown).toBe(
      1,
    )
    expect(JSON.stringify([...failed.records.values()])).not.toContain(
      "sensitive",
    )
  })

  it("marks abandoned sends unknown without contacting the provider", async () => {
    const f = fixture()
    f.records.set("user-a/2026-09-05", {
      id: "abandoned",
      userId: "user-a",
      groupId: "group-a",
      localDate: "2026-09-05",
      status: "sending",
      attemptedAt: new Date("2026-09-05T08:00:00Z"),
    })
    expect((await runMealReminders(f.db, f.send, now)).unknown).toBe(1)
    expect(f.send).not.toHaveBeenCalled()
    expect(f.records.get("user-a/2026-09-05")?.status).toBe("unknown")
  })
})
