import { useStore } from '@tanstack/react-form'
import type { ComponentProps } from 'react'
import { useFieldContext } from '~/server/forms/forms'

export default function SwitchField(props: { label?: string, className?: ComponentProps<'div'>['className'] }) {
  const field = useFieldContext<boolean>()

  const errors = useStore(field.store, (state) => state.meta.errors as { code: string, message: string }[])

  return (
    <div className={`my-2 ${props.className}`}>
      <label>
        {props.label && <div className='my-1'>{props.label}</div>}
        <input
          type="checkbox"
          className="toggle toggle-warning"
          title={field.name}
          checked={field.state.value}
          onBlur={field.handleBlur}
          onChange={(e) => field.handleChange(e.target.checked)}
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