"use client"
import { useI18n } from "~/i18n/client"
import { Minus, Plus, ShoppingBasket } from "lucide-react"
import { useState } from "react"

const ingredients = [
  ["Farfalle", 100],
  ["Cherry tomatoes", 75],
  ["Basil pesto", 25],
] as const

export function MealExample() {
  const { t } = useI18n()

  const [servings, setServings] = useState(2)
  return (
    <section
      aria-label={t("Example shopping list")}
      className="border-base-300 bg-base-100 relative mx-auto -mt-16 w-[92%] max-w-72 rounded-2xl border p-5 shadow-[0_14px_44px_-14px_#18352840] sm:absolute sm:bottom-0 sm:left-0 sm:m-0"
    >
      <h2 className="flex items-center gap-2 font-bold">
        <ShoppingBasket className="text-primary" size={20} aria-hidden />{" "}
        {t("Shopping list")}
      </h2>
      <div className="border-base-300 my-3 flex items-center justify-between border-y py-2 text-sm font-medium">
        <span>
          {t("Pesto pasta")}
          <br />
          <small className="text-base-content/70">{t("Servings")}</small>
        </span>
        <div className="bg-base-200 flex items-center gap-1 rounded-full">
          <button
            aria-label={t("Decrease servings")}
            disabled={servings === 1}
            onClick={() => setServings(servings - 1)}
            className="btn btn-circle btn-sm btn-ghost rounded-full"
          >
            <Minus size={15} />
          </button>
          <span className="min-w-5 text-center font-bold tabular-nums">
            {servings}
            <span className="sr-only">
              {" "}
              {t(servings === 1 ? "serving" : "servings")}
            </span>
          </span>
          <button
            aria-label={t("Increase servings")}
            disabled={servings === 12}
            onClick={() => setServings(servings + 1)}
            className="btn btn-circle btn-sm btn-ghost rounded-full"
          >
            <Plus size={15} />
          </button>
        </div>
      </div>
      <ul aria-live="polite" aria-atomic="true" className="space-y-2.5 text-sm">
        {ingredients.map(([name, grams]) => (
          <li key={name}>
            <label className="flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                className="checkbox checkbox-primary checkbox-sm peer"
              />
              <span className="grow peer-checked:line-through">
                {name === "Farfalle" ? name : t(name)}
              </span>
              <span className="text-base-content/75 tabular-nums">
                {grams * servings} g
              </span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  )
}
