import { getI18n } from "~/i18n/server"
import { auth } from "@clerk/nextjs/server"
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChevronRight,
  Plus,
  ShoppingBasket,
} from "lucide-react"
import Link from "~/app/_components/householdLink"
import { dateKeyInZone } from "~/lib/dates"
import { api } from "~/trpc/server"
import Landing from "./_components/landing"

export default async function Home() {
  const { locale, t } = await getI18n()

  const { userId } = await auth()
  const me = userId ? await api.users.getMe() : null
  if (!me?.group) return <Landing signedIn={!!userId} />
  const { timeZone, name, _count } = me.group
  const today = dateKeyInZone(new Date(), timeZone)
  const range = { startDate: today, days: 7 }
  const [meals, shopping] = await Promise.all([
    api.meals.getNextMeals(range),
    api.list.getShoppingList(range),
  ])
  const remaining =
    new Set(shopping.itemsToBuy.map((item) => item.foodItem.id)).size +
    shopping.customItems.filter((item) => !item.boughtAt).length
  const stats = [
    ["/calendar", CalendarDays, meals.length, t("Meals in the next 7 days")],
    ["/shopping", ShoppingBasket, remaining, t("Items left to buy")],
    ["/recipes", BookOpen, _count.recipes, t("Saved recipes")],
  ] as const
  const time = new Intl.DateTimeFormat(locale, {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  })
  const day = new Intl.DateTimeFormat(locale, {
    timeZone,
    weekday: "short",
    day: "numeric",
    month: "short",
  })
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-5 sm:py-9">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-primary mb-1 font-semibold">{name}</p>
          <h1 className="font-display text-4xl font-semibold sm:text-5xl">
            {me.name
              ? t("Welcome back, {name}", { name: me.name })
              : t("Your kitchen")}
          </h1>
        </div>
        <Link
          href={_count.recipes ? "/calendar" : "/recipes/new"}
          className="btn btn-primary"
        >
          <Plus size={18} aria-hidden />
          {_count.recipes ? t("Plan a meal") : t("Add your first recipe")}
        </Link>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {stats.map(([href, Icon, count, label]) => (
          <Link
            key={href}
            href={href}
            className="border-base-300 bg-base-100 hover:border-primary flex items-center gap-3 rounded-2xl border p-4 sm:flex-wrap sm:p-5"
          >
            <span className="bg-primary/10 text-primary rounded-xl p-2.5">
              <Icon size={22} aria-hidden />
            </span>
            <span className="text-2xl font-bold">{count}</span>
            <span className="order-last text-sm font-medium sm:w-full sm:text-base">
              {label}
            </span>
            <ChevronRight
              size={18}
              aria-hidden
              className="order-last ml-auto sm:order-none"
            />
          </Link>
        ))}
      </div>
      <section className="border-base-300 bg-base-100 rounded-2xl border p-5 sm:p-7">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-bold">{t("This week’s menu")}</h2>
          <Link
            href="/calendar"
            className="text-primary inline-flex items-center gap-2 font-semibold hover:underline"
          >
            {t("View meal plan")} <ArrowRight size={17} aria-hidden />
          </Link>
        </div>
        {meals.length ? (
          <>
            <ul className="divide-base-300 divide-y">
              {meals.map((meal) => (
                <li key={meal.id}>
                  <Link
                    href={`/recipes/${meal.recipeId}`}
                    className="hover:text-primary grid items-center gap-1 py-4 sm:grid-cols-[12rem_1fr_auto]"
                  >
                    <time
                      className="text-base-content/75 text-sm"
                      dateTime={meal.datetime.toISOString()}
                    >
                      {dateKeyInZone(meal.datetime, timeZone) === today
                        ? t("Today")
                        : day.format(meal.datetime)}{" "}
                      · {time.format(meal.datetime)}
                    </time>
                    <span className="font-bold">{meal.recipe.name}</span>
                    <span className="text-sm">
                      {meal.servings}{" "}
                      {meal.servings === 1 ? t("serving") : t("servings")}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="text-base-content/70 mt-4 text-sm">
              {t("Times shown in")} {timeZone}.
            </p>
          </>
        ) : (
          <div className="bg-base-200 rounded-xl p-5">
            <h3 className="mb-2 text-lg font-bold">
              {_count.recipes
                ? t("No meals planned yet")
                : t("Start with a favorite recipe")}
            </h3>
            <p className="max-w-lg">
              {_count.recipes
                ? t(
                    "Choose a recipe and the number of people eating. We’ll add the ingredients to your shopping list.",
                  )
                : t(
                    "Save the ingredients and steps, then pick a day to cook. Your shopping list will update automatically.",
                  )}
            </p>
            <Link
              href={_count.recipes ? "/recipes" : "/recipes/new"}
              className="btn btn-outline btn-primary mt-4"
            >
              {_count.recipes ? t("Choose a recipe") : t("Add a recipe")}
            </Link>
          </div>
        )}
      </section>
    </div>
  )
}
