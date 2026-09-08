"use client"
import { useRef, useState } from "react"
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

export default function Calendar() {
  const household = api.groups.getMyGroup.useQuery()
  const timeZone = household.data?.timeZone ?? "Europe/Berlin"
  const today = dateKeyInZone(new Date(), timeZone)
  const [chosenStart, setChosenStart] = useState<string>()
  const startDate = chosenStart ?? today
  const plannedMeals = api.meals.getNextMeals.useQuery(
    { startDate, days: 7 },
    { enabled: !!household.data, refetchOnWindowFocus: true },
  )
  const deleteMeal = api.meals.deleteMeal.useMutation()
  const utils = api.useUtils()
  const modal = useRef<HTMLDialogElement>(null)
  const [editing, setEditing] = useState<{
    key: number
    id?: string
    data?: Partial<Meal>
  }>({ key: 0 })
  const openMeal = (data?: Partial<Meal>, id?: string) => {
    setEditing((previous) => ({ key: previous.key + 1, data, id }))
    modal.current?.showModal()
  }
  const deleteAction = async (id: string) => {
    await deleteMeal.mutateAsync({ id })
    await Promise.all([
      utils.meals.invalidate(),
      utils.list.invalidate(),
      utils.recipes.invalidate(),
    ])
    modal.current?.close()
  }
  return (
    <div className="mx-auto max-w-4xl px-4 pb-10">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Meal planner</h1>
          <p className="text-base-content/80 text-sm">
            Times in {timeZone}. Select a meal to move or edit it.
          </p>
        </div>
        <button
          className="btn btn-primary"
          disabled={!household.data}
          onClick={() =>
            openMeal({
              datetime: localDateTimeToInstant(`${startDate}T18:00`, timeZone),
            })
          }
        >
          Plan meal
        </button>
      </div>
      <nav
        aria-label="Calendar week"
        className="mb-6 flex flex-wrap items-center gap-2"
      >
        <button
          className="btn btn-outline btn-sm"
          onClick={() => setChosenStart(addCalendarDays(startDate, -7))}
        >
          Previous week
        </button>
        <button
          className="btn btn-outline btn-sm"
          onClick={() => setChosenStart(undefined)}
        >
          Today
        </button>
        <button
          className="btn btn-outline btn-sm"
          onClick={() => setChosenStart(addCalendarDays(startDate, 7))}
        >
          Next week
        </button>
        <span className="text-sm" aria-live="polite">
          {startDate} – {addCalendarDays(startDate, 6)}
        </span>
      </nav>
      {(household.error ?? plannedMeals.error) && (
        <div role="alert" className="alert alert-error mb-4">
          Could not load your meal plan.{" "}
          <button
            className="btn btn-sm"
            onClick={() => {
              void household.refetch()
              void plannedMeals.refetch()
            }}
          >
            Retry
          </button>
        </div>
      )}
      {(household.isLoading || plannedMeals.isLoading) && <LoadingIndicator />}
      {household.data && plannedMeals.data && (
        <div className="space-y-4">
          {Array.from({ length: 7 }, (_, day) => {
            const date = addCalendarDays(startDate, day)
            const meals = (plannedMeals.data ?? []).filter(
              (meal) => dateKeyInZone(meal.datetime, timeZone) === date,
            )
            return (
              <section
                key={date}
                className="rounded-box border-base-300 bg-base-100 border p-4"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-semibold">
                    {new Date(`${date}T12:00:00Z`).toLocaleDateString(
                      undefined,
                      {
                        timeZone: "UTC",
                        weekday: "long",
                        month: "short",
                        day: "numeric",
                      },
                    )}
                    {date === today && " · Today"}
                  </h2>
                  <button
                    className="btn btn-sm btn-outline"
                    aria-label={`Add meal on ${date}`}
                    onClick={() =>
                      openMeal({
                        datetime: localDateTimeToInstant(
                          `${date}T18:00`,
                          timeZone,
                        ),
                      })
                    }
                  >
                    Add meal
                  </button>
                </div>
                {meals.length === 0 && (
                  <p className="text-base-content/80 text-sm">
                    No meals planned.
                  </p>
                )}
                <ul className="space-y-2">
                  {meals.map((meal) => (
                    <li
                      key={meal.id}
                      className="rounded-box bg-base-200 flex flex-col gap-1 p-2 sm:flex-row sm:gap-2"
                    >
                      <button
                        className="rounded-box hover:bg-base-300 focus-visible:outline-primary flex min-w-0 flex-1 flex-col items-start gap-1 p-2 text-left focus-visible:outline-2 sm:flex-row sm:gap-3"
                        aria-label={`Edit ${meal.recipe.name} at ${formatDateTimeInput(meal.datetime, timeZone).slice(11)}`}
                        onClick={() => openMeal(meal, meal.id)}
                      >
                        <time className="shrink-0 font-semibold">
                          {formatDateTimeInput(meal.datetime, timeZone).slice(
                            11,
                          )}
                        </time>
                        <span className="min-w-0">
                          <span className="block font-semibold break-words">
                            {meal.recipe.name}
                          </span>
                          <span className="text-sm">
                            {meal.servings} servings
                          </span>
                        </span>
                      </button>
                      <button
                        className="btn btn-sm btn-ghost self-end sm:self-center"
                        aria-label={`Duplicate ${meal.recipe.name}`}
                        onClick={() =>
                          openMeal({
                            datetime: meal.datetime,
                            recipeId: meal.recipeId,
                            recipe: meal.recipe,
                            servings: meal.servings,
                          })
                        }
                      >
                        Duplicate
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      )}
      <dialog
        ref={modal}
        className="modal"
        aria-label={editing.id ? "Edit meal" : "Plan meal"}
      >
        <div className="modal-box">
          <button
            type="button"
            className="btn btn-sm btn-circle btn-ghost absolute top-2 right-2"
            aria-label="Close meal editor"
            onClick={() => modal.current?.close()}
          >
            ✕
          </button>
          <MealForm
            key={editing.key}
            id={editing.id}
            initialData={editing.data}
            timeZone={timeZone}
            finishAction={() => modal.current?.close()}
            deleteAction={deleteAction}
          />
        </div>
        <form method="dialog" className="modal-backdrop">
          <button>Close</button>
        </form>
      </dialog>
    </div>
  )
}
