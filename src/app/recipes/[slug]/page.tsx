import { getI18n } from "~/i18n/server"
import { ArrowLeft, Pencil, Clock3, Users } from "lucide-react"
import { Prisma } from "@prisma/client"
import { TRPCError } from "@trpc/server"
import Link from "~/app/_components/householdLink"
import { notFound } from "next/navigation"
import RecipeCommentBox from "~/app/_components/recipeCommentBox"
import RecipeInstructions from "~/app/_components/recipeInstructions"
import RecipeSharing from "~/app/_components/recipeSharing"
import RecipeTools from "~/app/_components/recipeTools"
import RecipeTagList from "~/app/_components/recipeTagList"
import { api, HydrateClient } from "~/trpc/server"

export default async function RecipePage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { t } = await getI18n()

  const { slug: id } = await params
  const recipe = await api.recipes.getRecipe({ id }).catch((error: unknown) => {
    if (
      (error instanceof TRPCError &&
        (error.code === "NOT_FOUND" || error.code === "BAD_REQUEST")) ||
      (error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2025")
    )
      notFound()
    if (
      error instanceof TRPCError &&
      error.cause instanceof Prisma.PrismaClientKnownRequestError &&
      error.cause.code === "P2025"
    )
      notFound()
    throw error
  })
  return (
    <HydrateClient>
      <article className="mx-auto max-w-3xl space-y-6 px-4 pb-10 wrap-anywhere">
        <Link
          href="/recipes"
          className="text-primary inline-flex items-center gap-2 text-sm hover:underline"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          {t("Back to recipes")}
        </Link>
        <header className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h1 className="text-3xl font-bold">{recipe.name}</h1>
            {!recipe.readOnly && (
              <Link href={`/recipes/${id}/edit`} className="btn btn-outline">
                <Pencil size={16} aria-hidden="true" />
                {t("Edit recipe")}
              </Link>
            )}
          </div>
          {recipe.description && (
            <p className="text-base-content/80 whitespace-pre-line">
              {recipe.description}
            </p>
          )}
          <RecipeTagList value={recipe.tags} />
          <div className="flex flex-wrap gap-4 text-sm font-medium">
            {recipe.totalTimeMin > 0 && (
              <span className="flex items-center gap-2">
                <Clock3 size={16} aria-hidden="true" />
                {recipe.totalTimeMin} min
              </span>
            )}
            <span className="flex items-center gap-2">
              <Users size={16} aria-hidden="true" />
              {recipe.servings}{" "}
              {recipe.servings === 1 ? t("serving") : t("servings")}
            </span>
          </div>
        </header>
        {recipe.image?.startsWith("https://") && (
          <figure>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={recipe.image}
              referrerPolicy="no-referrer"
              alt={recipe.name}
              className="max-h-96 w-full rounded-2xl object-cover"
            />
          </figure>
        )}
        <RecipeSharing recipe={recipe} />
        <RecipeTools key={recipe.id} recipe={recipe} />
        <section className="border-base-300 bg-base-100 rounded-2xl border p-4 sm:p-6">
          <h2 className="mb-3 text-xl font-semibold">
            {t("Cooking instructions")}
          </h2>
          <RecipeInstructions value={recipe.instructions} />
        </section>
        {!recipe.readOnly && <RecipeCommentBox recipe={recipe} />}
      </article>
    </HydrateClient>
  )
}
