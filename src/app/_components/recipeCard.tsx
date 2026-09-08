import { DocumentTextIcon } from "@heroicons/react/24/outline"
import Link from "next/link"
import { type RouterOutputs } from "~/trpc/react"

type Recipe = RouterOutputs["recipes"]["getAllRecipes"][number]

export default function RecipeCard({ data: recipe }: { data: Recipe }) {
  // The API scopes these meals to the household's next seven local days.
  const planned = recipe.meals.length > 0
  return (
    <Link
      href={`/recipes/${recipe.id}`}
      className="rounded-box border-base-300 bg-base-200 flex gap-3 border p-4"
    >
      <DocumentTextIcon
        className="text-primary size-8 shrink-0"
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        <p className="font-semibold break-words">{recipe.name}</p>
        <p className="text-base-content/80 mt-1 line-clamp-2 text-sm break-words">
          {recipe.description}
        </p>
        <div className="text-base-content/80 mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs">
          {recipe.totalTimeMin > 0 && <span>{recipe.totalTimeMin} min</span>}
          <span>
            {planned
              ? "Planned in the next 7 days"
              : "Not planned in the next 7 days"}
          </span>
        </div>
      </div>
    </Link>
  )
}
