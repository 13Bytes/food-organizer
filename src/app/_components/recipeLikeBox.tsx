"use client"
import { api } from "~/trpc/react"
import { HeartIcon } from "@heroicons/react/24/outline";
import { HeartIcon as HeartIconFilled } from "@heroicons/react/24/solid";
import { useAuth, useSession } from "@clerk/nextjs";

export default function RecipeLikeBox({ recipeId }: { recipeId?: string }) {
  const { data: likes, isLoading } = api.recipes.getLikes.useQuery({ id: recipeId! }, { enabled: !!recipeId });
  const { userId, sessionClaims } = useAuth()

  const trpcUtils = api.useUtils()
  const isLiked = likes?.some((like) => like.userId === userId) ?? false

  const likeRequest = api.recipes.like.useMutation()
  const unlikeRequest = api.recipes.unlike.useMutation()

  const clickLikeButton = async () => {
    if (!recipeId) return

    if (isLiked) {
      unlikeRequest.mutate({ recipeId: recipeId }, {
        onSettled(data, error, variables, context) {
          trpcUtils.recipes.getLikes.setData({ id: recipeId }, (oldData) => {
            if (!oldData) return []
            return oldData.filter((like) => like.userId !== userId)
          })
          void trpcUtils.recipes.getLikes.invalidate({ id: recipeId })
        },
      })
    }
    else {
      likeRequest.mutate({ recipeId: recipeId }, {
        onSettled(data, error, variables, context) {
          trpcUtils.recipes.getLikes.setData({ id: recipeId }, (oldData) => {
            if (!oldData) return []
            return [
              ...oldData,
              {
                id: "optimistic-" + userId!,
                createdAt: new Date(),
                userId: userId!,
                recipeId: recipeId,
                user: { id: userId!, name: "You" }
              }
            ]
          })
          void trpcUtils.recipes.getLikes.invalidate({ id: recipeId })
        },
      })
    }
  }

  const likeUserList = (likes?.length ?? 0) > 0
    ? likes?.map((like) => like.user.name).join(", ") ?? ""
    : "Be the first one"

  return (
    <div className="flex items-center m-2">
      <div className="tooltip col-span-1"
        data-tip={`${likeUserList.slice(0, 20)}${(likeUserList?.length ?? 0) > 20 ? "..." : ""}`}
      >
        <button className="btn btn-ghost animate-in fade-in duration-1000" onClick={clickLikeButton}>
          {isLiked ? (
            <HeartIconFilled className="size-[1.6em] text-primary fill-mode-forwards" />
          ) : (
            <HeartIcon className="size-[1.5em]" />
          )}
          <div className="font-bold animate-in fade-in duration-1000">{likes?.length ?? " "}</div>
        </button>
      </div>
    </div>
  )
}