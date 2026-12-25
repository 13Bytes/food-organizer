"use client"
import { useI18n } from "~/i18n/client"
import { CalendarCheck, ChefHat, Clock3, Users } from "lucide-react"
import Link from "~/app/_components/householdLink"
import { useState } from "react"
import { type RouterOutputs } from "~/trpc/react"
import RecipeTagList from "./recipeTagList"

type Recipe = RouterOutputs["recipes"]["getAllRecipes"][number]

export default function RecipeCard({ data: recipe }: { data: Recipe }) {
  const { t } = useI18n()

  const [failedImage, setFailedImage] = useState<string>()
  return (
    <Link
      href={`/recipes/${recipe.id}`}
      className="group flex grow flex-col gap-3 rounded-t-2xl p-4 sm:p-5"
    >
      <div className="flex items-start gap-3">
        {recipe.image?.startsWith("https://") &&
        failedImage !== recipe.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            className="size-16 shrink-0 rounded-xl object-cover"
            src={recipe.image}
            onError={() => setFailedImage(recipe.image ?? undefined)}
          />
        ) : (
          <span className="bg-primary/10 text-primary grid size-12 shrink-0 place-items-center rounded-xl">
            <ChefHat aria-hidden="true" />
          </span>
        )}
        <div className="min-w-0">
          <h2 className="group-hover:text-primary text-lg leading-snug font-semibold wrap-anywhere">
            {recipe.name}
          </h2>
          {recipe.description && (
            <p className="text-base-content/75 mt-1 line-clamp-2 text-sm wrap-anywhere">
              {recipe.description}
            </p>
          )}
        </div>
      </div>
      <RecipeTagList value={recipe.tags} />
      <div className="text-base-content/75 mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 text-sm">
        {recipe.totalTimeMin > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <Clock3 size={16} aria-hidden="true" />
            {recipe.totalTimeMin} min
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <Users size={16} aria-hidden="true" />
          {recipe.servings}{" "}
          {recipe.servings === 1 ? t("serving") : t("servings")}
        </span>
        {recipe.archivedAt && (
          <span className="badge badge-sm badge-neutral">{t("Archived")}</span>
        )}
        {recipe.meals.length > 0 && (
          <span className="bg-primary/10 text-primary inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium">
            <CalendarCheck size={14} aria-hidden="true" />
            {t("Planned")}{" "}
            <span className="sr-only">{t("in the next 7 days")}</span>
          </span>
        )}
      </div>
    </Link>
  )
}
