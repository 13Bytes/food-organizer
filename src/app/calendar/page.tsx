"use client"
import { useI18n } from "~/i18n/client"

import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Pencil,
  Plus,
  Users,
  X,
} from "lucide-react"
import Link from "~/app/_components/householdLink"
import { useEffect, useRef, useState } from "react"
import {
  addCalendarDays,
  dateKeyInZone,
  formatDateTimeInput,
  localDateTimeToInstant,
} from "~/lib/dates"
import { api, type RouterOutputs } from "~/trpc/react"
import MealForm from "../_components/mealForm"
import LoadingIndicator from "../_components/loadingIndicator"

type Meal = RouterOutputs["meals"]["getNextMeals"][number]

function calendarDate(key: string) {
  return new Date(`${key}T12:00:00Z`)
}

export default function Calendar() {
  const { locale, t } = useI18n()

  const rangeFormat = new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  })
  const weekday = new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    weekday: "short",
  })

  const household = api.groups.getMyGroup.useQuery()
  const timeZone = household.data?.timeZone ?? "Europe/Berlin"
  const today = dateKeyInZone(new Date(), timeZone)
  const [chosenStart, setChosenStart] = useState<string>()
  const startDate = chosenStart ?? today
  const endDate = addCalendarDays(startDate, 6)
  const plannedMeals = api.meals.getNextMeals.useQuery(
    { startDate, days: 7 },
    { enabled: !!household.data, refetchOnWindowFocus: true },
  )
  const deleteMeal = api.meals.deleteMeal.useMutation()
  const utils = api.useUtils()
  const modal = useRef<HTMLDialogElement>(null)
  const [editing, setEditing] = useState<Partial<Meal>>()
  useEffect(() => {
    if (editing) modal.current?.showModal()
  }, [editing])

  function addMeal(date: string) {
    setEditing({ datetime: localDateTimeToInstant(`${date}T18:00`, timeZone) })
  }

  const deleteAction = async (id: string) => {
    await deleteMeal.mutateAsync({ id })
    await Promise.all([
      utils.meals.invalidate(),
      utils.list.invalidate(),
      utils.recipes.invalidate(),
    ])
  }

  const byDay = new Map<string, { meal: Meal; time: string }[]>()
  for (const meal of plannedMeals.data ?? []) {
    const local = formatDateTimeInput(meal.datetime, timeZone)
    const date = local.slice(0, 10)
    const entries = byDay.get(date) ?? []
    entries.push({ meal, time: local.slice(11) })
    byDay.set(date, entries)
  }

  return (
    <div className="mx-auto max-w-5xl px-4 pb-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">
          {t("Meal planner")}
        </h1>
        <button
          className="btn btn-primary"
          disabled={!household.data}
          onClick={() => addMeal(startDate)}
        >
          <Plus className="size-5" aria-hidden="true" />
          {t("Plan meal")}
        </button>
      </div>
      <nav
        aria-label={t("Calendar week")}
        className="mb-4 flex flex-wrap items-center justify-between gap-2"
      >
        <p className="font-semibold sm:text-lg" aria-live="polite">
          {rangeFormat.formatRange(
            calendarDate(startDate),
            calendarDate(endDate),
          )}
        </p>
        <div className="flex items-center gap-1">
          <button
            className="btn btn-ghost btn-square"
            aria-label={t("Previous week")}
            onClick={() => setChosenStart(addCalendarDays(startDate, -7))}
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            className="btn bg-base-100"
            onClick={() => setChosenStart(undefined)}
          >
            {t("Today")}
          </button>
          <button
            className="btn btn-ghost btn-square"
            aria-label={t("Next week")}
            onClick={() => setChosenStart(addCalendarDays(startDate, 7))}
          >
            <ChevronRight className="size-5" />
          </button>
        </div>
      </nav>
      {(household.error ?? plannedMeals.error) && (
        <div role="alert" className="alert alert-error mb-4">
          {t("Could not load your meal plan.")}
          <button
            className="btn btn-sm"
            onClick={() => {
              if (household.error) void household.refetch()
              if (household.data) void plannedMeals.refetch()
            }}
          >
            {t("Retry")}
          </button>
        </div>
      )}
      {(household.isLoading || plannedMeals.isLoading) && <LoadingIndicator />}
      {household.data && plannedMeals.data && (
        <>
          <div className="divide-base-300 border-base-300 bg-base-100 divide-y rounded-2xl border">
            {Array.from({ length: 7 }, (_, day) => {
              const date = addCalendarDays(startDate, day)
              const meals = byDay.get(date) ?? []
              const label = rangeFormat.format(calendarDate(date))
              return (
                <section
                  key={date}
                  aria-label={label}
                  className="flex items-start gap-2 p-3 sm:gap-5 sm:px-5 sm:py-4"
                >
                  <h2
                    className={`w-14 shrink-0 rounded-xl py-1.5 text-center sm:w-16 ${date === today ? "bg-primary text-primary-content" : "bg-base-200"}`}
                  >
                    <time
                      dateTime={date}
                      aria-current={date === today ? "date" : undefined}
                    >
                      <span className="block text-xs font-medium">
                        {date === today
                          ? t("Today")
                          : weekday.format(calendarDate(date))}
                      </span>
                      <span className="block text-xl font-bold">
                        {Number(date.slice(-2))}
                      </span>
                    </time>
                  </h2>
                  {meals.length === 0 ? (
                    <button
                      className="hover:bg-base-200 text-base-content/70 hover:text-primary flex min-h-14 flex-1 items-center gap-2 rounded-xl px-2 text-sm font-medium"
                      aria-label={t("Add meal on {date}", { date: label })}
                      onClick={() => addMeal(date)}
                    >
                      <Plus className="size-4" aria-hidden="true" />
                      {t("Add meal")}
                    </button>
                  ) : (
                    <>
                      <ul className="divide-base-300 min-w-0 flex-1 divide-y">
                        {meals.map(({ meal, time }) => (
                          <li
                            key={meal.id}
                            className="flex min-h-14 flex-wrap items-center gap-x-3 py-1 sm:flex-nowrap"
                          >
                            <div className="flex min-w-0 grow basis-36 flex-col gap-1 sm:flex-row sm:items-center sm:gap-4">
                              <time
                                className="text-primary text-sm font-semibold tabular-nums"
                                dateTime={meal.datetime.toISOString()}
                              >
                                {time}
                              </time>
                              <div className="min-w-0">
                                <Link
                                  className="hover:text-primary font-semibold wrap-anywhere hover:underline"
                                  href={`/recipes/${meal.recipeId}`}
                                >
                                  {meal.recipe.name}
                                </Link>
                                <span className="text-base-content/70 flex items-center gap-1.5 text-sm">
                                  <Users
                                    className="size-4"
                                    aria-hidden="true"
                                  />
                                  {meal.servings}{" "}
                                  {meal.servings === 1
                                    ? t("serving")
                                    : t("servings")}
                                </span>
                              </div>
                            </div>
                            <div className="flex shrink-0">
                              <button
                                className="btn btn-square btn-ghost"
                                title={t("Edit meal")}
                                aria-label={t("Edit {name} at {time}", {
                                  name: meal.recipe.name,
                                  time: time,
                                })}
                                onClick={() => setEditing(meal)}
                              >
                                <Pencil className="size-4" />
                              </button>
                              {!meal.recipe.archivedAt && (
                                <button
                                  className="btn btn-square btn-ghost"
                                  title={t("Duplicate meal")}
                                  aria-label={t("Duplicate {name}", {
                                    name: meal.recipe.name,
                                  })}
                                  onClick={() =>
                                    setEditing({
                                      recipeId: meal.recipeId,
                                      recipe: meal.recipe,
                                      servings: meal.servings,
                                      datetime: meal.datetime,
                                    })
                                  }
                                >
                                  <Copy className="size-4" />
                                </button>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                      <button
                        className="btn btn-square btn-ghost text-primary mt-2"
                        title={t("Add meal")}
                        aria-label={t("Add meal on {date}", { date: label })}
                        onClick={() => addMeal(date)}
                      >
                        <Plus className="size-5" />
                      </button>
                    </>
                  )}
                </section>
              )
            })}
          </div>
          <p className="text-base-content/70 mt-3 text-sm">
            {t("Times shown in")} {timeZone}.
          </p>
        </>
      )}
      <dialog
        ref={modal}
        className="modal"
        onClose={() => setEditing(undefined)}
        aria-label={editing?.id ? t("Edit meal") : t("Plan meal")}
      >
        <div className="modal-box">
          <button
            type="button"
            className="btn btn-circle btn-ghost absolute top-3 right-3"
            aria-label={t("Close meal editor")}
            onClick={() => modal.current?.close()}
          >
            <X className="size-5" />
          </button>
          {editing && (
            <MealForm
              id={editing.id}
              initialData={editing}
              timeZone={timeZone}
              finishAction={(datetime) => {
                const saved = dateKeyInZone(datetime, timeZone)
                if (saved < startDate || saved > endDate) setChosenStart(saved)
                modal.current?.close()
              }}
              deleteAction={deleteAction}
            />
          )}
        </div>
        <form method="dialog" className="modal-backdrop">
          <button>{t("Close")}</button>
        </form>
      </dialog>
    </div>
  )
}
