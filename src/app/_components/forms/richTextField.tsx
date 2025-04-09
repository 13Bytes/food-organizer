"use client"
import { useStore } from '@tanstack/react-form';
import { useFieldContext } from '~/server/forms/forms';
import Editor from '../editor';

export default function RichTextField({ label }: { label: string }) {
    const field = useFieldContext<string>()
    const errors = useStore(field.store, (state) => state.meta.errors as { code: string, message: string }[])

    return (
        <div className='my-3'>
            <label>
                <div className='my-1'>{label}</div>
            </label>
            <Editor onChange={field.handleChange} value={field.state.value}  />
            <p className='text-sm font-extralight mb-2'>
                I understand markdown
            </p>

            {errors.map((error, index) => (
                <div key={error.code} className='text-error text-sm'>
                    {error.message}
                </div>
            ))}
        </div>
    )
}