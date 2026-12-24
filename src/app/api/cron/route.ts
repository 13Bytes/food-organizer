import type { NextRequest } from "next/server"
import { env } from "~/env"
import { db } from "~/server/db"
import { runMealReminders } from "~/server/services/reminders"
import { sendSMS } from "~/server/sms"

export async function GET(request: NextRequest) {
  // An unset secret must never authorize the literal "Bearer undefined".
  if (
    !env.CRON_SECRET?.trim() ||
    request.headers.get("authorization") !== `Bearer ${env.CRON_SECRET}`
  ) {
    return new Response("Unauthorized", { status: 401 })
  }
  if (env.NODE_ENV !== "production") {
    return Response.json({
      success: true,
      skipped: "SMS sending is disabled outside production.",
    })
  }
  try {
    const summary = await runMealReminders(db, sendSMS)
    // Surface a failure to the scheduler without exposing phone numbers/messages.
    const success = summary.failed === 0 && summary.unknown === 0
    return Response.json(
      { success, ...summary },
      { status: success ? 200 : 502 },
    )
  } catch {
    return Response.json(
      {
        success: false,
        error:
          "Reminder processing failed. Check database availability and delivery records.",
      },
      { status: 500 },
    )
  }
}
