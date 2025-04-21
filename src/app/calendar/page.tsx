"use client"
import dayjs from 'dayjs'
import { api, type RouterOutputs } from '~/trpc/react'
import { UserIcon } from "@heroicons/react/24/outline";
import LoadingIndicator from '../_components/loadingIndicator';
import AddButton from '../_components/addButton';
import { useEffect, useRef, useState } from 'react';
import MealForm from '../_components/mealForm';
import type { zIdType } from '~/types/generalZod';

type Meal = RouterOutputs["meals"]["getNextMeals"][number]

export default function Calendar() {
    const deleteMealRequest = api.meals.deleteMeal.useMutation()
    const apiUtils = api.useUtils();
    const modalRef = useRef<HTMLDialogElement>(null);
    const [editModalInitial, setEditModalInitial] = useState<{ initialData: Meal | undefined, id: zIdType | undefined, open: boolean }>(
        { initialData: undefined, id: undefined, open: false });

    useEffect(() => {
        if (editModalInitial.open) {
            modalRef.current?.showModal()
        }
        else {
            modalRef.current?.close();
        }
    }, [editModalInitial, modalRef])

    const closeEditModal = () => {
        setEditModalInitial(state => ({ ...state, open: false }))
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

    const plannedMeals = api.meals.getNextMeals.useQuery()
    if (plannedMeals.data === undefined) {
        return <LoadingIndicator />
    }
    return (
        <>
            <div className=''>
                <ul className="timeline timeline-vertical [--timeline-col-start:1rem]">
                    {days.map((dayInc) => {
                        const day = today.add(dayInc, 'day')
                        const meals = plannedMeals.data
                            .filter(meal => dayjs(meal.datetime).isSame(day, 'day'))
                            .sort((a, b) => dayjs(a.datetime).isBefore(dayjs(b.datetime)) ? -1 : 1)
                        return (
                            <li key={dayInc}>
                                <hr />
                                <div className="timeline-middle">
                                    <div className="badge badge-xl">{day.format('DD.MM.YYYY')}</div>
                                </div>
                                <div className="timeline-end">
                                    <div className='flex flex-row flex-wrap gap-2 mt-3'>
                                        {meals.map((meal) => (
                                            <div key={meal.id}
                                                className="grid grid-cols-2 bg-base-200 rounded-box border border-base-300 p-4 cursor-pointer"
                                                onClick={() => setEditModalInitial({ initialData: meal, id: meal.id, open: true })}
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
            <AddButton onClick={() => setEditModalInitial({ initialData: undefined, id: undefined, open: true })} />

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