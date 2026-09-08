import { auth } from "@clerk/nextjs/server";
import { api, HydrateClient } from "~/trpc/server";
import Link from "next/link";
import { dateKeyInZone } from "~/lib/dates";

export default async function Home() {
  const { userId } = await auth();
  const me = userId ? await api.users.getMe() : null;
  if (userId && me?.groupId) {
    const [recipes, meals, shopping] = await Promise.all([api.recipes.getAllRecipes(), api.meals.getNextMeals(), api.list.getShoppingList()]);
    const today = dateKeyInZone(new Date(), shopping.timeZone);
    const todaysMeals = meals.filter(meal => dateKeyInZone(meal.datetime, shopping.timeZone) === today);
    const setup = !recipes.length || !meals.length;
    return <HydrateClient><div className="mx-auto max-w-6xl space-y-8 px-4 py-5">
      <section><p className="mb-2 text-sm font-semibold">{me.group?.name ?? "Your kitchen"}</p><h1 className="text-3xl font-bold sm:text-4xl">{me.name ? `Welcome back, ${me.name}` : "Your kitchen this week"}</h1><p className="mt-3">Plan a meal, pick up what you need, and cook together.</p></section>
      <div className="grid gap-4 sm:grid-cols-3">
        <Link href="/calendar" className="rounded-box border border-base-300 bg-base-100 p-5 hover:border-primary"><span className="block text-3xl font-bold">{meals.length}</span><span className="mt-2 block font-semibold">Meals planned this week →</span></Link>
        <Link href="/shopping" className="rounded-box border border-base-300 bg-base-100 p-5 hover:border-primary"><span className="block text-3xl font-bold">{shopping.itemsToBuy.length + shopping.customItems.filter(item => !item.boughtAt).length}</span><span className="mt-2 block font-semibold">Shopping entries to check →</span></Link>
        <Link href="/recipes" className="rounded-box border border-base-300 bg-base-100 p-5 hover:border-primary"><span className="block text-3xl font-bold">{recipes.length}</span><span className="mt-2 block font-semibold">Recipes in your collection →</span></Link>
      </div>
      <section className="rounded-box border border-base-300 bg-base-100 p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-semibold">Today</h2><Link href="/calendar" className="link">View meal plan</Link></div>
        {todaysMeals.length ? <ul className="space-y-3">{todaysMeals.map(meal => <li key={meal.id} className="flex flex-wrap justify-between gap-2"><Link href={`/recipes/${meal.recipeId}`} className="link font-semibold">{meal.recipe.name}</Link><span>{new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit", timeZone: shopping.timeZone }).format(meal.datetime)} · {meal.servings} servings</span></li>)}</ul> : <p>No meals planned today. <Link href="/calendar" className="link">Choose something to cook.</Link></p>}
        <p className="mt-4 text-sm">Times shown in {shopping.timeZone}.</p>
      </section>
      {setup && <section className="rounded-box border border-base-300 bg-base-100 p-5 sm:p-6"><h2 className="mb-4 text-2xl font-semibold">Your first meal, from recipe to table</h2><ol className="list-inside list-decimal space-y-3">
        <li><Link className="link" href="/recipes/new">Add a recipe</Link>{recipes.length > 0 && " — done"}</li>
        <li><Link className="link" href="/calendar">Plan a meal and choose the servings</Link>{meals.length > 0 && " — done"}</li>
        <li><Link className="link" href="/shopping">Open your automatic shopping list</Link></li>
      </ol></section>}
    </div></HydrateClient>;
  }
  return <div className="mx-auto max-w-6xl px-4 py-10 sm:py-16">
    <section className="max-w-3xl"><p className="mb-4 font-semibold text-primary">Food Organizer</p><h1 className="text-4xl leading-tight font-bold sm:text-6xl">Decide what to cook.<br />Know what to buy.</h1><p className="my-6 max-w-2xl text-lg">Keep your recipes, plan meals for the week, and turn their ingredients into a shopping list everyone in your household can use.</p><Link href={userId ? "/group" : "/sign-in?redirect_url=%2Fgroup"} className="btn btn-primary">{userId ? "Set up your household" : "Start planning"}</Link><p className="mt-3 text-sm">Use it on your own or invite the people you cook with.</p></section>
    <ol className="mt-12 grid gap-5 md:grid-cols-3">
      <li className="rounded-box border border-base-300 bg-base-100 p-6"><p className="mb-3 font-semibold text-primary">01 · Save a recipe</p><h2 className="mb-3 text-xl font-semibold">Your usual pasta, all in one place</h2><p>Add ingredients, quantities, and cooking steps. Keep the recipes your household actually cooks.</p></li>
      <li className="rounded-box border border-base-300 bg-base-100 p-6"><p className="mb-3 font-semibold text-primary">02 · Pick a day</p><h2 className="mb-3 text-xl font-semibold">Tuesday dinner for four</h2><p>Choose the recipe, time, and number of servings. Everyone can see what is planned.</p></li>
      <li className="rounded-box border border-base-300 bg-base-100 p-6"><p className="mb-3 font-semibold text-primary">03 · Shop together</p><h2 className="mb-3 text-xl font-semibold">The right ingredients, ready to check</h2><p>Your list uses the meals and servings you planned. Add household extras and check items off as you shop.</p></li>
    </ol>
  </div>;
}
