"use client"
import { useI18n } from "~/i18n/client"
export default function LoadingIndicator({
  className = "",
}: {
  className?: string
}) {
  const { t } = useI18n()

  return (
    <div
      role="status"
      className={`text-primary mt-16 flex w-full justify-center ${className}`}
    >
      <span className="loading loading-dots loading-xl" aria-hidden />
      <span className="sr-only">{t("Loading…")}</span>
    </div>
  )
}
