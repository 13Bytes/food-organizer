"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { api, type RouterOutputs } from "~/trpc/react";
import MealForm from "./mealForm";
import { FormError } from "./requestState";

export default function RecipeTools({ recipe }: { recipe: RouterOutputs["recipes"]["getRecipe"] }) {
  const [servings, setServings] = useState(recipe.servings);
  const [error, setError] = useState<unknown>(null);
  const plan = useRef<HTMLDialogElement>(null);
  const [planKey, setPlanKey] = useState(0);
  const archive = api.recipes.archiveRecipe.useMutation();
  const restore = api.recipes.restoreRecipe.useMutation();
  const duplicate = api.recipes.duplicateRecipe.useMutation();
  const utils = api.useUtils();
  const router = useRouter();
  const pending = archive.isPending || restore.isPending || duplicate.isPending;
  async function changeArchive() {
    setError(null);
    try {
      if (recipe.archivedAt) await restore.mutateAsync({ id: recipe.id });
      else await archive.mutateAsync({ id: recipe.id });
      await utils.recipes.invalidate(); router.refresh();
    } catch (cause) { setError(cause); }
  }
  return <section className="space-y-4">
    {recipe.archivedAt && <p className="alert">This recipe is archived. Existing meal plans are kept; restore it to plan new meals.</p>}
    <div className="flex flex-wrap gap-2">
      <button type="button" className="btn btn-primary" disabled={!!recipe.archivedAt} onClick={() => { setPlanKey(n => n + 1); plan.current?.showModal(); }}>Plan this recipe</button>
      <button type="button" className="btn btn-outline" disabled={pending} onClick={() => {
        setError(null); void duplicate.mutateAsync({ id: recipe.id }).then(async result => { await utils.recipes.invalidate(); router.push(`/recipes/${result.id}/edit`); }).catch((cause: unknown) => setError(cause));
      }}>Duplicate recipe</button>
      <button type="button" className="btn btn-ghost" disabled={pending} onClick={() => { void changeArchive(); }}>{recipe.archivedAt ? "Restore recipe" : "Archive recipe"}</button>
    </div>
    <FormError error={error} />
    <div className="flex flex-wrap items-center gap-3"><h2 className="text-xl font-semibold">Ingredients</h2>
      <label className="flex items-center gap-2">Servings <input type="number" className="input w-24" value={servings} min={1} max={100} step={1} onChange={e => { const value = e.target.valueAsNumber; if (Number.isInteger(value) && value >= 1 && value <= 100) setServings(value); }} /></label>
    </div>
    <p className="text-sm text-base-content/75">Quantities below are scaled for {servings}. The saved recipe serves {recipe.servings}; written cooking steps stay as saved.</p>
    <ul className="divide-y divide-base-300 rounded-lg border border-base-300">{recipe.recipeItems.map(item => <li key={item.id} className="flex flex-wrap justify-between gap-3 p-3">
      <span>{item.foodItem.name}{item.details && <span className="ml-1 text-base-content/75">({item.details})</span>}</span>
      <span className="font-semibold tabular-nums">{new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(item.quantityPerServing * servings)} {item.foodItem.unit}</span>
    </li>)}</ul>
    <dialog ref={plan} className="modal" aria-labelledby="plan-recipe-title"><div className="modal-box">
      <div className="mb-4 flex items-center justify-between gap-3"><h2 id="plan-recipe-title" className="text-xl font-bold">Plan {recipe.name}</h2><button type="button" className="btn btn-ghost" onClick={() => plan.current?.close()}>Close</button></div>
      <MealForm key={planKey} initialData={{ recipeId: recipe.id, servings: Math.min(servings, 20), datetime: new Date() }} finishAction={() => plan.current?.close()} />
    </div><form method="dialog" className="modal-backdrop"><button>Close meal dialog</button></form></dialog>
  </section>;
}
