"use client"
import { useI18n } from "~/i18n/client"
import { useAuth } from "@clerk/nextjs"
import { useId, useState, type ComponentProps } from "react"
import { api, type RouterOutputs } from "~/trpc/react"
import RecipeLikeBox from "./recipeLikeBox"
import { FormError, RequestError } from "./requestState"

export default function RecipeCommentBox({
  recipe,
  className = "",
}: {
  recipe: RouterOutputs["recipes"]["getRecipe"]
  className?: ComponentProps<"div">["className"]
}) {
  const { locale, t } = useI18n()

  const { userId } = useAuth()
  const inputId = useId()
  const add = api.recipes.addComment.useMutation()
  const remove = api.recipes.deleteComment.useMutation()
  const comments = api.recipes.getComments.useQuery(
    { recipeId: recipe.id },
    { initialData: recipe.comments },
  )
  const utils = api.useUtils()
  const [text, setText] = useState("")
  const [error, setError] = useState<unknown>(null)
  const busy = add.isPending || remove.isPending
  const invalidate = () =>
    utils.recipes.getComments.invalidate({ recipeId: recipe.id })
  return (
    <section
      className={`bg-base-100 border-base-300 space-y-4 rounded-2xl border p-4 sm:p-6 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">{t("Comments")}</h2>
        <RecipeLikeBox recipeId={recipe.id} />
      </div>
      {comments.isError && (
        <RequestError error={comments.error} retry={() => comments.refetch()} />
      )}
      {comments.data.map((comment) => (
        <div key={comment.id} className="bg-base-200 rounded-lg p-3">
          <div className="flex items-center justify-between gap-2">
            <p>
              <strong>{comment.user.name ?? t("Household member")}</strong>{" "}
              <time
                dateTime={comment.createdAt.toISOString()}
                className="text-base-content/75 text-sm"
              >
                {comment.createdAt.toLocaleDateString(
                  locale === "de" ? "de" : "en-GB",
                  {
                    dateStyle: "medium",
                    timeZone: "UTC",
                  },
                )}
              </time>
            </p>
            {comment.user.id === userId && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={busy}
                aria-label={t("Delete your comment")}
                onClick={() => {
                  if (!window.confirm(t("Delete this comment?"))) return
                  setError(null)
                  void remove
                    .mutateAsync({ commentId: comment.id })
                    .then(invalidate)
                    .catch((cause: unknown) => setError(cause))
                }}
              >
                {t("Delete")}
              </button>
            )}
          </div>
          <p className="mt-2 break-words whitespace-pre-wrap">
            {comment.comment}
          </p>
        </div>
      ))}
      <FormError error={error} />
      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (busy || !text.trim()) return
          setError(null)
          void add
            .mutateAsync({ recipeId: recipe.id, comment: text })
            .then(async () => {
              setText("")
              await invalidate()
            })
            .catch((cause: unknown) => setError(cause))
        }}
      >
        <label htmlFor={inputId} className="mb-1 block font-medium">
          {t("Add a comment")}
        </label>
        <textarea
          id={inputId}
          className="textarea w-full"
          maxLength={10_000}
          value={text}
          disabled={busy}
          onChange={(e) => setText(e.target.value)}
        />
        <button
          type="submit"
          className="btn btn-primary mt-2"
          disabled={busy || !text.trim()}
        >
          {add.isPending ? t("Posting…") : t("Post comment")}
        </button>
      </form>
    </section>
  )
}
