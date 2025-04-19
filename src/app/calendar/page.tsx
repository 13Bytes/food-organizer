import dayjs from 'dayjs'
import { api } from '~/trpc/server'

export default async function Calendar() {
    const today = dayjs()
    const days = new Array(21).fill(null).map((_, i) => i)

    const plannedMeals = await api.meals.getNextMeals()
    return (
        <>
            <div className=''>
                <ul className="timeline timeline-vertical [--timeline-col-start:1rem]">
                    {days.map((dayInc) => {
                        const day = today.add(dayInc, 'day')
                        const meals = plannedMeals.filter(meal => dayjs(meal.datetime).isSame(day, 'day'))
                        return (
                            <li key={dayInc}>
                                <hr />
                                <div className="timeline-middle">
                                    <div className="badge badge-xl">{day.format('DD.MM.YYYY')}</div>
                                </div>
                                <div className="timeline-end">
                                    <div className='flex flex-row flex-wrap gap-2 mt-3'>
                                        {meals.map((meal) => (
                                            <div key={meal.id} className="flex flex-col items-center bg-base-200 rounded-box border border-base-300 p-4">
                                                <div className='flex flex-row gap-x-4 items-center'>
                                                    <div className="text-xl font-bold">{dayjs(meal.datetime).format('HH:mm')}</div>
                                                    <div className="text-xl font-semibold">{meal.recipe.name}</div>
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
        </>
    )
}