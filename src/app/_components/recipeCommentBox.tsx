"use client"
import { TrashIcon } from "@heroicons/react/24/outline";
import { useState, type ComponentProps } from "react";
import { api, type RouterOutputs } from "~/trpc/react";
import type { zIdType } from "~/types/generalZod";
import { useAutoAnimate } from '@formkit/auto-animate/react'


type Recipe = RouterOutputs["recipes"]["getRecipe"];


export default function RecipeCommentBox({ recipe, className }: { recipe: Recipe, className?: ComponentProps<'div'>['className'] }) {
    const addCommentRequest = api.recipes.addComment.useMutation();
    const deleteCommentRequest = api.recipes.deleteComment.useMutation();
    const getCommentRequest = api.recipes.getComments.useQuery({ recipeId: recipe.id }, { initialData: recipe.comments });
    const comments = getCommentRequest.data ?? []

     const [commentListRef] = useAutoAnimate()
    const [commentText, setCommentText] = useState<string>("");
    const [grayOutInput, setGrayOutInput] = useState<boolean>(false);
    const trpcUtils = api.useUtils();

    function deleteComment(id: zIdType) {
        trpcUtils.recipes.getComments.setData({ recipeId: recipe.id }, (oldData) => {
            if (!oldData) return []
            return oldData.filter((comment) => comment.id !== id)
        });
        deleteCommentRequest.mutate({ commentId: id }, {
            onSettled: () => {
                void trpcUtils.recipes.getComments.invalidate({ recipeId: recipe.id })
            }
        });
    }

    function addComment() {
        setGrayOutInput(true);
        addCommentRequest.mutate({ recipeId: recipe.id, comment: commentText }, {
            onSuccess: () => {
                setCommentText("");
                void trpcUtils.recipes.getComments.invalidate();
            },
            onSettled: () => {
                setGrayOutInput(false);
            }
        })
    }

    return (
        <div className={`card md:shadow-xl bg-base-200 ${className}`}>
            <div className="card-body" ref={commentListRef}>
                <div className="flex flex-row justify-between">
                    <h1 className="card-title text-xl font-bold">Comments</h1>
                </div>
                {comments.map((comment) => (
                    <div key={comment.id} className="p-2 outline-1 prose rounded" >
                        <div className="mb-1 flex flex-row justify-between items-center">
                            <p className="font-bold my-0!">{comment.user.name} <span className="font-extralight">{comment.createdAt.toLocaleDateString()}</span></p>
                            <button className="btn btn-sm btn-circle btn-ghost" onClick={() => deleteComment(comment.id)}><TrashIcon className="h-5 w-5" /></button>
                        </div>
                        <p className="text-gray-600 mt-0 pt-0">{comment.comment}</p>
                    </div>
                ))}

                <div className="mt-4 flex flex-col items-start gap-0.5">
                    <textarea
                        className="textarea w-full max-w-[65ch]"
                        disabled={grayOutInput}
                        placeholder="Add a comment"
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                    />
                    <button
                        className="btn btn-primary mt-2"
                        onClick={addComment}
                    >
                        Add Comment
                    </button>
                </div>
            </div>
        </div>
    )
}