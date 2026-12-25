import { getI18n } from "~/i18n/server"
import Image from "next/image"
import Link from "~/app/_components/householdLink"
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ShoppingBasket,
} from "lucide-react"
import { MealExample } from "./mealExample"

const steps = [
  [
    BookOpen,
    "Save your recipes",
    "Keep ingredients, quantities and cooking instructions together in a shared recipe book.",
  ],
  [
    CalendarDays,
    "Plan your meals",
    "Pick a day, a time and how many people you’re cooking for. Adjust the plan as your week changes.",
  ],
  [
    ShoppingBasket,
    "Shop together",
    "Get one list with quantities scaled to your meals. Add extras and check things off together.",
  ],
] as const

export default async function Landing({ signedIn }: { signedIn: boolean }) {
  const { t } = await getI18n()

  return (
    <div className="mx-auto max-w-7xl px-5 sm:px-8">
      <section className="grid items-center gap-9 py-7 sm:py-12 lg:grid-cols-[.95fr_1.05fr] lg:gap-10 lg:py-16">
        <div>
          <h1 className="font-display text-[clamp(2.2rem,10vw,2.7rem)] leading-[1.07] tracking-[-.045em] sm:text-6xl lg:text-[clamp(3.2rem,5.25vw,4.6rem)]">
            {t("Plan your meals.")}
            <br />
            <em className="text-primary font-medium">{t("Shop together.")}</em>
          </h1>
          <p className="text-base-content/80 mt-6 max-w-md text-lg leading-relaxed">
            {t(
              "Save your favorite recipes and plan the week. Food Organizer turns your meals into a shopping list your whole household can use.",
            )}
          </p>
          <Link
            href={signedIn ? "/group" : "/sign-in?redirect_url=%2Fgroup"}
            className="btn btn-primary btn-lg mt-7 gap-4 rounded-xl"
          >
            {signedIn ? t("Set up your household") : t("Start planning")}
            <ArrowRight size={19} aria-hidden />
          </Link>
        </div>
        <div className="relative mx-auto w-full max-w-xl sm:pb-8 sm:pl-12">
          <Image
            src="/pesto-farfalle.webp"
            width={1280}
            height={1200}
            sizes="(max-width:640px) 95vw, 528px"
            priority
            alt={t("Farfalle with basil pesto and cherry tomatoes")}
            className="aspect-[1.15] w-full rounded-[2rem] object-cover"
          />
          <MealExample />
        </div>
      </section>
      <section
        id="how-it-works"
        className="border-base-300 border-t py-10 sm:py-14"
      >
        <h2 className="font-display text-3xl tracking-tight sm:text-4xl">
          {t("How it works")}
        </h2>
        <ol className="mt-8 grid gap-8 md:grid-cols-3 md:gap-10">
          {steps.map(([Icon, title, description], i) => (
            <li key={title}>
              <div className="flex items-center gap-3">
                <span
                  className={`grid size-11 shrink-0 place-items-center rounded-2xl ${["bg-primary/10 text-primary", "bg-accent/10 text-accent", "bg-secondary/10 text-secondary"][i]}`}
                >
                  <Icon aria-hidden size={22} />
                </span>
                <h3 className="text-xl font-bold">{t(title)}</h3>
              </div>
              <p className="text-base-content/75 mt-3 max-w-sm leading-relaxed">
                {t(description)}
              </p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
