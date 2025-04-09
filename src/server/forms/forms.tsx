import { createFormHookContexts } from '@tanstack/react-form'
import { createFormHook } from '@tanstack/react-form'
import { lazy } from 'react'
import dynamic from 'next/dynamic';


export const { fieldContext, useFieldContext, formContext, useFormContext } = createFormHookContexts()


const TextField = dynamic(() => import('~/app/_components/forms/textField'))
const NumberField = dynamic(() => import('~/app/_components/forms/numberField'))
const SliderField = dynamic(() => import('~/app/_components/forms/sliderField'))
const RichTextField = dynamic(() => import('~/app/_components/forms/richTextField'))


function SubscribeButton({ label }: { label: string }) {
    const form = useFormContext()
    return (
        <form.Subscribe selector={(state) => state.isSubmitting} >
            {(isSubmitting) => <button className="btn btn-primary" disabled={isSubmitting}>{label}</button>}
        </form.Subscribe>
    )
}

export const { useAppForm, withForm } = createFormHook({
    fieldComponents: {
        TextField,
        RichTextField,
        NumberField,
        SliderField
    },
    formComponents: {
        SubscribeButton,
    },
    fieldContext,
    formContext,
})  