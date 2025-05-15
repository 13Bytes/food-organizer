"use client"
import dayjs from 'dayjs'
import { api, type RouterOutputs } from '~/trpc/react'
import { UserIcon } from "@heroicons/react/24/outline";
import LoadingIndicator from '../_components/loadingIndicator';
import AddButton from '../_components/addButton';
import { useEffect, useRef, useState, type HTMLAttributes } from 'react';
import MealForm from '../_components/mealForm';
import type { zIdType } from '~/types/generalZod';

type Meal = RouterOutputs["meals"]["getNextMeals"][number]

export default function Calendar() {
  const deleteMealRequest = api.meals.deleteMeal.useMutation()
  const apiUtils = api.useUtils();
  const modalRef = useRef<HTMLDialogElement>(null);
  const [editModalInitial, setEditModalInitial] =
    useState<{ initialData: Partial<Meal> | undefined, id: zIdType | undefined }>({
      initialData: undefined, id: undefined
    });


  const closeEditModal = () => {
    modalRef.current?.close();
  }

  const deleteAction = async (id: zIdType) => {
    closeEditModal()
    deleteMealRequest.mutate({ id }, {
      onSettled: () => {
        void apiUtils.meals.invalidate()
      }
    })
  }

  const today = dayjs()
  const days = new Array(21).fill(null).map((_, i) => i)

  const getBgColor = (datetime: Date): React.ComponentProps<'div'>['className'] => {
    if (dayjs(datetime).hour() < 11) {
      return "bg-base-100"
    }
    else if (dayjs(datetime).hour() < 18) {
      return "bg-base-300"
    }
    else {
      return "bg-accent"
    }
  }

  const plannedMeals = api.meals.getNextMeals.useQuery()
  if (plannedMeals.data === undefined) {
    return <LoadingIndicator />
  }
  return (
    <>
      <div className='px-4'>
        <ul className="timeline timeline-vertical [--timeline-col-start:1rem] animate-in fade-in">
          {days.map((dayInc) => {
            const day = today.add(dayInc, 'day')
            const meals = plannedMeals.data
              .filter(meal => dayjs(meal.datetime).isSame(day, 'day'))
              .sort((a, b) => dayjs(a.datetime).isBefore(dayjs(b.datetime)) ? -1 : 1)
            return (
              <li key={dayInc} className='gap-0.5'>
                <hr />
                <div className="timeline-middle">
                  <div 
                  className={`badge badge-xl w-44 cursor-pointer ${(day.day() === 0 || day.day() === 6) ? 'badge-secondary' : ''}`}
                  onClick={() => {
                    setEditModalInitial({ initialData: {datetime: day.toDate()}, id: undefined })
                    modalRef.current?.showModal()
                  }}
                  >
                    {day.format('dd - DD.MM.YYYY')}
                  </div>
                </div>
                <div className="timeline-end">
                  <div className='flex flex-row flex-wrap gap-2 mt-10 md:mt-3'>
                    {meals.map((meal) => (
                      <div key={meal.id}
                        className={`grid grid-cols-2 rounded-box border border-base-300 p-4 cursor-pointer ${getBgColor(meal.datetime)}`}
                        onClick={() => {
                          setEditModalInitial({ initialData: meal, id: meal.id });
                          modalRef.current?.showModal();
                        }}
                      >
                        <div className="text-xl font-bold">{dayjs(meal.datetime).format('HH:mm')}</div>
                        <div className="text-xl font-semibold">{meal.recipe.name}</div>
                        <div className="text-sm opacity-70 flex items-center">
                          <UserIcon className="h-4 w-4" />
                          {meal.servings}
                        </div>
                        <div className="text-sm opacity-50">{meal.recipe.description}</div>
                      </div>
                    ))}
                  </div>
                </div>
                <hr />
              </li>
            )
          })}
        </ul>
      </div>
      <AddButton onClick={() => {
        setEditModalInitial({ initialData: undefined, id: undefined })
        modalRef.current?.showModal()
      }} />

      <dialog ref={modalRef} className="modal">
        <div className="modal-box">
          <form method="dialog">
            <button className="btn btn-sm btn-circle btn-ghost absolute right-2 top-2">✕</button>
          </form>
          <MealForm id={editModalInitial.id} initialData={editModalInitial.initialData} finishAction={closeEditModal} deleteAction={deleteAction} />
        </div>
        <form method="dialog" className="modal-backdrop">
          <button>close</button>
        </form>
      </dialog>
    </>
  )
}