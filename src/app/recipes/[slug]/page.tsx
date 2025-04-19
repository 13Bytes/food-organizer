import Image from "next/image";
import { api, HydrateClient } from "~/trpc/server";
import type { RouterOutputs } from "~/trpc/react";
import Link from 'next/link'
import { PencilSquareIcon } from "@heroicons/react/20/solid";

type Recipe = RouterOutputs["recipes"]["getRecipe"];

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
    const { slug: id } = await params;
    const recipe = await api.recipes.getRecipe({ id });

    return (
        <HydrateClient>
            <div className="container mx-auto p-6">
                <div className="card bg-base-100 shadow-xl">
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
                        <div className="flex glex-row justify-between">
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
                                        {item.quantityPerServing} {item.foodItem.unit} {item.foodItem.name} {item.details && `(${item.details})`}
                                    </li>
                                ))}
                            </ul>
                        </div>
                        <div className="mt-4">
                            <h2 className="text-xl font-semibold">Instructions</h2>
                            <p className="whitespace-pre-line">{recipe.instructions}</p>
                        </div>
                    </div>
                </div>
            </div>
        </HydrateClient>
    );
}
