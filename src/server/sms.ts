import { env } from "~/env"

export type SmsResult =
  | { status: "sent"; providerId: string }
  | { status: "failed"; error: string; retryable: boolean }
  | { status: "unknown" | "skipped"; error: string }

type SmsConfig = { username?: string; password?: string; timeoutMs?: number }

/** "sent" means accepted by 46elks, not confirmed delivery to the handset.
 * https://46elks.com/docs/send-sms
 * Never expose provider bodies: they can contain the recipient and message.
 */
export function createSmsSender(
  config: SmsConfig,
  fetcher: typeof fetch = fetch,
) {
  return async (to: string, message: string): Promise<SmsResult> => {
    if (!config.username?.trim() || !config.password?.trim()) {
      return { status: "skipped", error: "SMS credentials are not configured." }
    }
    if (!/^\+[1-9]\d{6,14}$/.test(to)) {
      return {
        status: "failed",
        error: "Invalid recipient phone number.",
        retryable: false,
      }
    }
    if (!message.trim()) {
      return { status: "skipped", error: "There are no meals to include." }
    }
    const controller = new AbortController()
    const timeout = setTimeout(
      () => controller.abort(),
      config.timeoutMs ?? 10_000,
    )
    try {
      const response = await fetcher("https://api.46elks.com/a1/sms", {
        method: "POST",
        body: new URLSearchParams({ from: "FoodManager", to, message }),
        headers: {
          Authorization: `Basic ${Buffer.from(`${config.username}:${config.password}`).toString("base64")}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        signal: controller.signal,
        redirect: "error",
      })
      if (!response.ok) {
        // 408/5xx may occur after acceptance; never retry these automatically.
        if (
          response.status >= 400 &&
          response.status < 500 &&
          response.status !== 408
        ) {
          return {
            status: "failed",
            error: `SMS provider rejected the request (HTTP ${response.status}).`,
            retryable: response.status === 429,
          }
        }
        return {
          status: "unknown",
          error: `SMS provider outcome is uncertain (HTTP ${response.status}).`,
        }
      }
      const body: unknown = await response.json()
      if (
        typeof body === "object" &&
        body !== null &&
        "status" in body &&
        "id" in body &&
        typeof body.id === "string"
      ) {
        if (body.status === "failed")
          return {
            status: "failed",
            error: "SMS provider reported delivery failure.",
            retryable: false,
          }
        if (
          ["created", "sent", "delivered"].includes(String(body.status)) &&
          body.id.length > 0
        ) {
          return { status: "sent", providerId: body.id }
        }
      }
      return {
        status: "unknown",
        error: "SMS provider returned an unrecognized response.",
      }
    } catch {
      // A timeout or connection loss cannot prove that the provider did not accept it.
      return {
        status: "unknown",
        error: "SMS request was interrupted; acceptance is uncertain.",
      }
    } finally {
      clearTimeout(timeout)
    }
  }
}

export const sendSMS = async (to: string, message: string) =>
  createSmsSender({
    username: env.SMS_46ELKS_API_USERNAME,
    password: env.SMS_46ELKS_API_PASSWORD,
  })(to, message)

export type SendSMSParams = Parameters<typeof sendSMS>
