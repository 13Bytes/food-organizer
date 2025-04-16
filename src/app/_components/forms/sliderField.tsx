import { useStore } from '@tanstack/react-form'
import { useFieldContext } from '~/server/forms/forms'

export default function SliderField({ label, min, max, step }: { label: string, min: number, max: number, step?: number }) {
    const field = useFieldContext<number>()

    const errors = useStore(field.store, (state) => state.meta.errors as { code: string, message: string }[])

    return (
        <div className='my-5'>
            <label >
                <div className='flex flex-row gap-2 my-2 items-center'>
                    <div className='my-1'>{label}:</div>
                    <input
                        type="number"
                        className="input input-ghost input-sm w-20"
                        min={min} max={max} step={step ?? 1}
                        value={field.state.value}
                        onBlur={field.handleBlur}
                        onChange={(e) => field.handleChange(e.target.valueAsNumber)}
                    />
                </div>
                <input
                    type="range"
                    className="range"
                    min={min} max={max} step={step ?? 1}
                    title={field.name}
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.valueAsNumber)}
                />
            </label>
            {errors.map((error, index) => (
                <div key={error.code} className='text-error text-sm'>
                    {error.message}
                </div>
            ))}
        </div>
    )
}