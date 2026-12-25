"use client"
import { useI18n } from "~/i18n/client"
import { Heart } from "lucide-react"
import { useAuth } from "@clerk/nextjs"
import { useState } from "react"
import { api } from "~/trpc/react"
import { FormError } from "./requestState"

export default function RecipeLikeBox({ recipeId }: { recipeId?: string }) {
  const { t } = useI18n()

  const { userId } = useAuth()
  const likes = api.recipes.getLikes.useQuery(
    { id: recipeId ?? "" },
    { enabled: !!recipeId },
  )
  const like = api.recipes.like.useMutation()
  const unlike = api.recipes.unlike.useMutation()
  const utils = api.useUtils()
  const [error, setError] = useState<unknown>(null)
  const selected = likes.data?.some((item) => item.userId === userId) ?? false
  return (
    <div>
      <button
        type="button"
        className={selected ? "btn btn-primary" : "btn btn-outline"}
        aria-pressed={selected}
        disabled={
          !recipeId ||
          likes.isLoading ||
          likes.isError ||
          like.isPending ||
          unlike.isPending
        }
        onClick={() => {
          if (!recipeId) return
          setError(null)
          const mutation = selected
            ? unlike.mutateAsync({ recipeId })
            : like.mutateAsync({ recipeId })
          void mutation
            .then(() => utils.recipes.getLikes.invalidate({ id: recipeId }))
            .catch((cause: unknown) => setError(cause))
        }}
      >
        <Heart
          size={18}
          fill={selected ? "currentColor" : "none"}
          aria-hidden="true"
        />
        {selected ? t("Liked") : t("Like recipe")} · {likes.data?.length ?? 0}
      </button>
      <FormError error={error ?? likes.error} />
    </div>
  )
}
