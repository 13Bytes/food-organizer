"use client"

import { createContext, useContext, useMemo, type ReactNode } from "react"
import { translations, type Locale } from "./messages"

const I18n = createContext(translations("en"))

export function LocaleProvider({
  locale,
  children,
}: {
  locale: Locale
  children: ReactNode
}) {
  const value = useMemo(() => translations(locale), [locale])
  return <I18n.Provider value={value}>{children}</I18n.Provider>
}

export function useI18n() {
  return useContext(I18n)
}

export function LanguageSwitch({ onChange }: { onChange?: () => void }) {
  const { locale, t } = useI18n()
  return (
    <select
      className="select select-sm w-20"
      aria-label={t("Language")}
      value={locale}
      onChange={(event) => {
        document.cookie = `locale=${event.target.value}; Path=/; Max-Age=31536000; SameSite=Lax`
        if (onChange) onChange()
        else window.location.reload()
      }}
    >
      <option value="en" lang="en">
        EN
      </option>
      <option value="de" lang="de">
        DE
      </option>
    </select>
  )
}
