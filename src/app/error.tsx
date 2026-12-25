"use client"
import { useI18n } from "~/i18n/client"
import { RequestError } from "./_components/requestState"

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error
  reset: () => void
}) {
  const { t } = useI18n()

  return (
    <section className="mx-auto max-w-2xl px-4">
      <h1 className="text-2xl font-bold">{t("This page could not load")}</h1>
      <RequestError error={error} retry={reset} />
    </section>
  )
}
