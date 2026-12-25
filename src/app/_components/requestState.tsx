"use client"
import { useI18n } from "~/i18n/client"

export function errorMessage(
  error: unknown,
  t: ReturnType<typeof useI18n>["t"],
): string {
  if (
    error instanceof Error &&
    !/Invalid .*invocation|prisma|SQL|database|ECONN/i.test(error.message)
  )
    return t.error(error.message)
  return t(
    "Something went wrong. Your changes have not been confirmed. Please try again.",
  )
}

export function FormError({ error }: { error: unknown }) {
  const { t } = useI18n()
  return error ? (
    <div role="alert" className="alert alert-error my-3 text-sm">
      {errorMessage(error, t)}
    </div>
  ) : null
}

export function RequestError({
  error,
  retry,
}: {
  error: unknown
  retry: () => unknown
}) {
  const { t } = useI18n()

  return (
    <div className="mx-auto max-w-xl p-4">
      <FormError error={error} />
      <button
        type="button"
        className="btn btn-outline"
        onClick={() => {
          void retry()
        }}
      >
        {t("Try again")}
      </button>
    </div>
  )
}

export function FieldErrors({ id, errors }: { id: string; errors: unknown[] }) {
  const { t } = useI18n()

  if (!errors.length) return null
  return (
    <div id={id} className="text-error mt-1 text-sm" role="alert">
      {errors.map((error, index) => (
        <p key={index}>
          {typeof error === "string"
            ? t.error(error)
            : error && typeof error === "object" && "message" in error
              ? t.error(String(error.message))
              : t("Please check this value.")}
        </p>
      ))}
    </div>
  )
}
