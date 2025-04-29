import { useStore } from '@tanstack/react-form'
import { useFieldContext } from '~/server/forms/forms'

export default function SelectorField(props: { label?: string, defaultSelectionText?: string, options: { id: string, label: string }[] | undefined }) {
    const field = useFieldContext<string>()

    const errors = useStore(field.store, (state) => state.meta.errors as { code: string, message: string }[])

    return (
      <div className='my-2'>
            <label>
                {props.label && <div className='my-1'>{props.label}</div>}
                <select
                    className="select"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
                >

                    <option disabled={true} value={"fallback"}>{props.defaultSelectionText ?? ""}</option>

                    {props.options?.map((o) => (
                        <option key={o.id} value={o.id}>{o.label}</option>
                    ))}
                </select>
            </label>
            {errors.map((error, index) => (
              <div key={error.code} className='text-error text-sm ml-5'>
                    {error.message}
                </div>
            ))}
        </div>
    )
}