import { Prisma } from "@prisma/client";
import { TRPCError } from "@trpc/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import RecipeCommentBox from "~/app/_components/recipeCommentBox";
import RecipeInstructions from "~/app/_components/recipeInstructions";
import RecipeLikeBox from "~/app/_components/recipeLikeBox";
import RecipeTools from "~/app/_components/recipeTools";
import { api, HydrateClient } from "~/trpc/server";

export default async function RecipePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug: id } = await params;
  const recipe = await api.recipes.getRecipe({ id }).catch((error: unknown) => {
    if ((error instanceof TRPCError && (error.code === "NOT_FOUND" || error.code === "BAD_REQUEST")) || (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025")) notFound();
    if (error instanceof TRPCError && error.cause instanceof Prisma.PrismaClientKnownRequestError && error.cause.code === "P2025") notFound();
    throw error;
  });
  return <HydrateClient><article className="mx-auto max-w-3xl space-y-6 px-4">
    <Link href="/recipes" className="link">Back to recipes</Link>
    <header className="space-y-3"><div className="flex flex-wrap items-start justify-between gap-3"><h1 className="text-3xl font-bold">{recipe.name}</h1><Link href={`/recipes/${id}/edit`} className="btn btn-outline">Edit recipe</Link></div>
      <p className="text-base-content/80">{recipe.description}</p><p className="font-medium">{recipe.totalTimeMin} minutes · {recipe.servings} servings</p>
    </header>
    {recipe.image?.startsWith("https://") && <figure>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={recipe.image} alt={recipe.name} className="max-h-96 w-full rounded-xl object-cover" />
    </figure>}
    <RecipeTools recipe={recipe} />
    <section className="rounded-xl border border-base-300 bg-base-100 p-4 sm:p-6"><h2 className="mb-3 text-xl font-semibold">Cooking instructions</h2><RecipeInstructions value={recipe.instructions} /></section>
    <RecipeLikeBox recipeId={id} />
    <RecipeCommentBox recipe={recipe} />
  </article></HydrateClient>;
}
