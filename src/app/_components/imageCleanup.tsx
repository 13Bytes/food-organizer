"use client"
import { useI18n } from "~/i18n/client"

import { useState } from "react"
import { api } from "~/trpc/react"
import { FormError, RequestError } from "./requestState"
import LoadingIndicator from "./loadingIndicator"

export default function ImageCleanup() {
  const { locale, t } = useI18n()

  const images = api.images.listUnusedImages.useQuery()
  const remove = api.images.deleteUnusedImage.useMutation()
  const utils = api.useUtils()
  const [selected, setSelected] = useState<string>()
  const [error, setError] = useState<unknown>()
  const [message, setMessage] = useState("")
  return (
    <section className="rounded-box border-base-300 bg-base-100 mx-auto mt-6 max-w-xl border p-5 sm:p-7">
      <h2 className="mb-3 text-xl font-semibold">
        {t("Unused images")}
        {images.data ? ` (${images.data.length})` : ""}
      </h2>
      <p className="mb-4 text-sm">
        {t(
          "New uploads are protected for 24 hours. Older tracked images appear here when no saved household recipe uses them, including archived recipes. Images uploaded before tracking began are not listed.",
        )}
      </p>
      <p className="mb-4 text-sm">
        {t(
          "Recipe images use public links: anyone with a link can view the image. Keep private information out of uploads.",
        )}
      </p>
      {images.isLoading && <LoadingIndicator />}
      {images.error && (
        <RequestError error={images.error} retry={images.refetch} />
      )}
      <FormError error={error} />
      <p role="status" className="text-sm">
        {message}
      </p>
      {images.data?.length === 0 && (
        <p>{t("No unused images are ready for cleanup.")}</p>
      )}
      <ul className="space-y-4">
        {images.data?.map((image) => (
          <li key={image.id} className="rounded-box border-base-300 border p-3">
            <a
              href={image.url}
              target="_blank"
              rel="noreferrer"
              className="link break-all"
            >
              {t("Open image in a new tab")}
            </a>
            <p className="my-2 text-sm">
              {t("Uploaded")}{" "}
              {new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(
                image.createdAt,
              )}
            </p>
            {selected !== image.id ? (
              <button
                className="btn btn-sm btn-outline"
                disabled={remove.isPending}
                onClick={() => {
                  setSelected(image.id)
                  setError(undefined)
                }}
              >
                {t("Delete image…")}
              </button>
            ) : (
              <div
                role="group"
                aria-label={t("Confirm permanent image deletion")}
              >
                <p className="mb-3 text-sm">
                  {t(
                    "Delete this image permanently? Check that no open editor has unsaved work using it. Existing copies of its public link will stop working.",
                  )}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    className="btn btn-sm btn-error"
                    disabled={remove.isPending}
                    aria-busy={remove.isPending}
                    onClick={async () => {
                      setError(undefined)
                      setMessage("")
                      try {
                        await remove.mutateAsync({ id: image.id })
                        setSelected(undefined)
                        await utils.images.invalidate()
                        setMessage(t("Image deleted."))
                      } catch (error) {
                        setError(error)
                      }
                    }}
                  >
                    {remove.isPending
                      ? t("Deleting…")
                      : t("Permanently delete")}
                  </button>
                  <button
                    className="btn btn-sm"
                    disabled={remove.isPending}
                    onClick={() => setSelected(undefined)}
                  >
                    {t("Keep image")}
                  </button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
