import Image from "next/image";
import { api, HydrateClient } from "~/trpc/server";
import type { RouterOutputs } from "~/trpc/react";
import Link from 'next/link'
import { PencilSquareIcon } from "@heroicons/react/20/solid";
import Editor from "~/app/_components/editor";
import RecipeLikeBox from "~/app/_components/recipeLikeBox";

type Recipe = RouterOutputs["recipes"]["getRecipe"];

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug: id } = await params;
  const recipe = await api.recipes.getRecipe({ id });

  return (
    <HydrateClient>
      <div className="container mx-auto md:p-6">
        <div className="card md:shadow-xl bg-base-200">
          {recipe.image && <figure>
            <Image
              src={recipe.image}
              alt={recipe.name}
              width={800}
              height={400}
              className="w-full object-cover"
            />
          </figure>}
          <div className="card-body">
            <div className="flex flex-row justify-between">
              <h1 className="card-title text-3xl font-bold">{recipe.name}</h1>
              <Link href={`/recipes/${id}/edit`} type="button" className="btn btn-neutral btn-outline">
                <PencilSquareIcon className="h-6 w-6" />
                Edit
              </Link>
            </div>
            <p className="text-gray-600">{recipe.description}</p>
            <div className="mt-4">
              <h2 className="text-xl font-semibold">Details</h2>
              <ul className="list-disc list-inside">
                <li><strong>Servings:</strong> {recipe.servings}</li>
                <li><strong>Total Time:</strong> {recipe.totalTimeMin} minutes</li>
              </ul>
            </div>
            <div className="mt-4">
              <h2 className="text-xl font-semibold">Ingredients</h2>
              <ul className="list-disc list-inside">
                {recipe.recipeItems.map((item) => (
                  <li key={item.foodItem.id}>
                    {item.quantity} {item.foodItem.unit} {item.foodItem.name} {item.details && `(${item.details})`}
                  </li>
                ))}
              </ul>
            </div>
            <div className="mt-4">
              <h2 className="text-xl font-semibold mb-2">Instructions ({recipe.servings} Persons)</h2>
              <Editor value={recipe.instructions} readonly={true} />
            </div>
          </div>
          <RecipeLikeBox recipeId={id} />
        </div>

         {/* <div className="card md:shadow-xl bg-base-200 mt-4">
           <div className="card-body">
            <div className="flex flex-row justify-between">
              <h1 className="card-title text-xl font-bold">Comments</h1>
            </div>
            <p className="text-gray-600">Hi</p>
          </div>
        </div> */}
      </div>
    </HydrateClient>
  );
}
