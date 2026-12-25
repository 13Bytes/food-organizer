import { cookies } from "next/headers"
import { translations } from "./messages"

export async function getI18n() {
  const locale = (await cookies()).get("locale")?.value
  return translations(locale === "de" ? "de" : "en")
}
