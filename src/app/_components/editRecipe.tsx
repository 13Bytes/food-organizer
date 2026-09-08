"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAppForm } from "~/server/forms/forms";
import { api, type RouterOutputs } from "~/trpc/react";
import { zCreateRecipe, type zCreateRecipeType } from "~/types/validators";
import IngredientForm from "./ingredientForm";
import LoadingIndicator from "./loadingIndicator";
import { FormError, RequestError } from "./requestState";

type Recipe = RouterOutputs["recipes"]["getRecipe"];
export default function EditRecipe({ id }: { id?: string }) {
  const recipe = api.recipes.getRecipe.useQuery({ id: id ?? "" }, { enabled: !!id });
  if (id && recipe.isError) return <RequestError error={recipe.error} retry={() => recipe.refetch()} />;
  if (id && !recipe.data) return <LoadingIndicator />;
  return <RecipeForm key={id ?? "new"} recipe={recipe.data} />;
}

function RecipeForm({ recipe }: { recipe?: Recipe }) {
  const allFoodItems = api.foodItems.getAllFoodItems.useQuery();
  const createRecipe = api.recipes.createRecipe.useMutation();
  const updateRecipe = api.recipes.updateRecipe.useMutation();
  const utils = api.useUtils();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [ingredientFormKey, setIngredientFormKey] = useState(0);
  const [error, setError] = useState<unknown>(null);
  const defaults: zCreateRecipeType = {
    name: recipe?.name ?? "", description: recipe?.description ?? "", image: recipe?.image ?? "", servings: recipe?.servings ?? 2,
    totalTimeMin: recipe?.totalTimeMin ?? 20, instructions: recipe?.instructions ?? "",
    recipeItems: recipe?.recipeItems.map(item => ({ id: item.id, foodItemId: item.foodItemId, quantity: item.quantity, details: item.details ?? "" })) ?? [],
  };
  const form = useAppForm({ defaultValues: defaults, validators: { onChange: zCreateRecipe }, onSubmit: async ({ value }) => {
    setError(null);
    try {
      const saved = recipe ? await updateRecipe.mutateAsync({ ...value, id: recipe.id }) : await createRecipe.mutateAsync(value);
      await utils.recipes.invalidate(); await utils.list.invalidate();
      form.reset(value);
      router.push(`/recipes/${saved.id}`); router.refresh();
    } catch (cause) { setError(cause); }
  } });
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (form.state.isDirty) event.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [form]);
  return <div className="mx-auto max-w-3xl px-4">
    <h1 className="mb-6 text-3xl font-bold">{recipe ? "Edit recipe" : "Create a recipe"}</h1>
    <form className="space-y-5 rounded-xl border border-base-300 bg-base-100 p-4 sm:p-6" onSubmit={e => { e.preventDefault(); void form.handleSubmit(); }}>
      <form.AppField name="name">{field => <field.TextField label="Recipe name" />}</form.AppField>
      <form.AppField name="description">{field => <field.TextField label="Short description" />}</form.AppField>
      <form.AppField name="image">{field => <field.TextField label="Cover image URL" placeholder="Optional HTTPS image link" />}</form.AppField>
      <div className="grid gap-4 sm:grid-cols-2">
        <form.AppField name="servings">{field => <field.SliderField label="Servings" min={1} max={100} />}</form.AppField>
        <form.AppField name="totalTimeMin">{field => <field.NumberField label="Total time (minutes)" min={0} max={10080} step={1} />}</form.AppField>
      </div>
      <form.Field name="recipeItems" mode="array">{field => <section>
        <h2 className="text-xl font-semibold">Ingredients</h2><p className="mb-3 text-sm text-base-content/75">Enter quantities for the number of servings above.</p>
        <ul className="space-y-3">{field.state.value.map((item, index) => <li key={item.id ?? index} className="rounded-lg border border-base-300 p-3">
          <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
            <form.AppField name={`recipeItems[${index}].foodItemId`}>{f => <f.SelectorFieldAutocomplete label="Ingredient" defaultSelectionText="Choose an ingredient" options={(allFoodItems.data ?? []).map(i => ({ id: i.id, label: `${i.name}${i.details ? ` (${i.details})` : ""} [${i.unit}]` }))} />}</form.AppField>
            <form.AppField name={`recipeItems[${index}].quantity`}>{f => <f.NumberField label="Quantity" min={0} step={0.01} />}</form.AppField>
          </div>
          <form.AppField name={`recipeItems[${index}].details`}>{f => <f.TextField label="Preparation note" placeholder="Optional, e.g. finely chopped" />}</form.AppField>
          <button type="button" className="btn btn-ghost text-error" aria-label={`Remove ingredient ${index + 1}`} onClick={() => field.removeValue(index)}>Remove ingredient</button>
        </li>)}</ul>
        <div className="mt-3 flex flex-wrap gap-2"><button type="button" className="btn btn-outline" onClick={() => field.pushValue({ foodItemId: "fallback", quantity: 1, details: "" })}>Add ingredient</button>
          <button type="button" className="btn btn-ghost" onClick={() => { setIngredientFormKey(n => n + 1); dialog.current?.showModal(); }}>Create a new ingredient</button></div>
        {allFoodItems.isError && <RequestError error={allFoodItems.error} retry={() => allFoodItems.refetch()} />}
      </section>}</form.Field>
      <form.AppField name="instructions">{field => <field.RichTextField label="Cooking instructions" />}</form.AppField>
      <FormError error={error} />
      <div className="flex gap-3"><form.AppForm><form.SubscribeButton label="Save recipe" /></form.AppForm>
        <button type="button" className="btn btn-ghost" onClick={() => { if (!form.state.isDirty || window.confirm("Discard your unsaved recipe changes?")) router.push(recipe ? `/recipes/${recipe.id}` : "/recipes"); }}>Cancel</button></div>
    </form>
    <dialog ref={dialog} aria-labelledby="recipe-ingredient-dialog-title" className="modal">
      <div className="modal-box"><div className="mb-4 flex items-center justify-between gap-2"><h2 id="recipe-ingredient-dialog-title" className="text-xl font-semibold">Create an ingredient</h2><button type="button" className="btn btn-ghost" onClick={() => dialog.current?.close()}>Close</button></div>
        <IngredientForm key={ingredientFormKey} finishAction={() => dialog.current?.close()} /></div>
      <form method="dialog" className="modal-backdrop"><button>Close ingredient dialog</button></form>
    </dialog>
  </div>;
}
