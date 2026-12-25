import type { PrismaClient } from "@prisma/client"
import {
  dateKeyInZone,
  dateRangeForDays,
  formatDateTimeInput,
} from "~/lib/dates"
import type { SmsResult } from "~/server/sms"

type ReminderDb = Pick<PrismaClient, "group" | "meal" | "reminderDelivery">
type SmsSender = (to: string, message: string) => Promise<SmsResult>
type MealSummary = {
  datetime: Date
  servings: number
  recipe: { name: string }
}

export function buildReminderMessage(
  meals: MealSummary[],
  now: Date,
  timeZone: string,
): string | null {
  const localDate = dateKeyInZone(now, timeZone)
  const lines = meals
    .filter(
      (meal) =>
        dateKeyInZone(meal.datetime, timeZone) === localDate &&
        meal.datetime.getTime() >= now.getTime() - 3_600_000,
    )
    .sort((a, b) => a.datetime.getTime() - b.datetime.getTime())
    .map(
      (meal) =>
        `- ${formatDateTimeInput(meal.datetime, timeZone).slice(11)}: ${meal.recipe.name} (${meal.servings} servings)`,
    )
  return lines.length ? `FoodManager daily update:\n${lines.join("\n")}` : null
}

/** An atomic unique insert claims one recipient/day before contacting the provider.
 * Unknown outcomes (including a crash after claiming) require manual reconciliation;
 * they are never automatically resent. This favors avoiding duplicate paid messages.
 */
export async function runMealReminders(
  db: ReminderDb,
  send: SmsSender,
  now = new Date(),
) {
  const summary = {
    sent: 0,
    failed: 0,
    unknown: 0,
    skipped: 0,
    alreadyClaimed: 0,
    emptyGroups: 0,
  }
  const groups = await db.group.findMany({
    where: {
      memberships: {
        some: { remindersEnabled: true, user: { phoneNumber: { not: null } } },
      },
    },
    select: {
      id: true,
      name: true,
      timeZone: true,
      memberships: {
        where: { remindersEnabled: true, user: { phoneNumber: { not: null } } },
        select: { user: { select: { id: true, phoneNumber: true } } },
      },
    },
  })
  for (const group of groups) {
    const localDate = dateKeyInZone(now, group.timeZone)
    const range = dateRangeForDays(localDate, 1, group.timeZone)
    // Recover abandoned claims conservatively. Never hand them to a second sender.
    const abandoned = await db.reminderDelivery.updateMany({
      where: {
        groupId: group.id,
        status: "sending",
        attemptedAt: { lt: new Date(now.getTime() - 300_000) },
      },
      data: {
        status: "unknown",
        error:
          "Sending process stopped before its result was recorded; reconcile with the provider.",
      },
    })
    summary.unknown += abandoned.count
    const meals = await db.meal.findMany({
      where: {
        groupId: group.id,
        recipe: { groupId: group.id },
        datetime: { gte: range.start, lt: range.end },
      },
      select: {
        datetime: true,
        servings: true,
        recipe: { select: { name: true } },
      },
      orderBy: { datetime: "asc" },
    })
    const message = buildReminderMessage(meals, now, group.timeZone)
    if (!message) {
      summary.emptyGroups++
      continue
    }
    for (const { user } of group.memberships) {
      if (!user.phoneNumber?.trim()) {
        summary.skipped++
        continue
      }
      let delivery: { id: string }
      try {
        delivery = await db.reminderDelivery.create({
          data: {
            userId: user.id,
            groupId: group.id,
            localDate,
            status: "sending",
            attemptedAt: now,
          },
          select: { id: true },
        })
      } catch (error) {
        if (
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          error.code === "P2002"
        ) {
          summary.alreadyClaimed++
          continue
        }
        throw error
      }
      let result: SmsResult
      try {
        result = await send(user.phoneNumber, group.name + " · " + message)
        // Only a definitive provider rejection is safe to retry, at most once.
        if (result.status === "failed" && result.retryable)
          result = await send(user.phoneNumber, group.name + " · " + message)
      } catch {
        result = {
          status: "unknown",
          error: "SMS sender stopped without a confirmed outcome.",
        }
      }
      await db.reminderDelivery.updateMany({
        where: { id: delivery.id, groupId: group.id, status: "sending" },
        data: {
          status: result.status,
          sentAt: result.status === "sent" ? now : null,
          providerId: result.status === "sent" ? result.providerId : null,
          error: result.status === "sent" ? null : result.error,
        },
      })
      summary[result.status]++
    }
  }
  return summary
}
