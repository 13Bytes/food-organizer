import de from "./de.json"

export type Locale = "en" | "de"
export type Message = keyof typeof de

export function translations(locale: Locale) {
  function t(key: Message, values?: Record<string, string | number>) {
    const text = locale === "de" ? de[key] : key
    return values
      ? text.replace(/\{(\w+)\}/g, (match, name: string) =>
          String(values[name] ?? match),
        )
      : text
  }
  t.error = (message: string) =>
    Object.hasOwn(de, message) ? t(message as Message) : message
  return { locale, t }
}
