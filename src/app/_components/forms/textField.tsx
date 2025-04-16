import { useStore } from '@tanstack/react-form'
import type { ZodError } from 'zod'
import { useFieldContext } from '~/server/forms/forms'

export default function TextField(props: { label?: string, placeholder?: string }) {
    const field = useFieldContext<string>()

    const errors = useStore(field.store, (state) => state.meta.errors as {code: string, message: string}[])

    return (
        <div className='my-2'>
            <label>
                {props.label && <div className='my-1'>{props.label}</div>}
                <input
                    className="input"   
                    name={field.name}
                    placeholder={props.placeholder}
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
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