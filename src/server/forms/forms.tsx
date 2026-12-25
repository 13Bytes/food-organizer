import { useI18n } from "~/i18n/client"
import { createFormHookContexts } from "@tanstack/react-form"
import { createFormHook } from "@tanstack/react-form"
import { lazy } from "react"
import dynamic from "next/dynamic"

export const { fieldContext, useFieldContext, formContext, useFormContext } =
  createFormHookContexts()

const TextField = dynamic(() => import("~/app/_components/forms/textField"))
const NumberField = dynamic(() => import("~/app/_components/forms/numberField"))
const SelectorField = dynamic(
  () => import("~/app/_components/forms/selectorField"),
)
const SliderField = dynamic(() => import("~/app/_components/forms/sliderField"))
const RichTextField = dynamic(
  () => import("~/app/_components/forms/richTextField"),
)
const DateTimeField = dynamic(
  () => import("~/app/_components/forms/datetimeField"),
)
const SwitchField = dynamic(() => import("~/app/_components/forms/switchField"))
const SelectorFieldAutocomplete = dynamic(
  () => import("~/app/_components/forms/selectorFieldAutocomplete"),
)

function SubscribeButton({ label }: { label: string }) {
  const { t } = useI18n()
  const form = useFormContext()
  return (
    <form.Subscribe
      selector={(state) => [state.isSubmitting, state.canSubmit] as const}
    >
      {([isSubmitting, canSubmit]) => (
        <button
          type="submit"
          className="btn btn-primary"
          disabled={isSubmitting || !canSubmit}
          aria-busy={isSubmitting}
        >
          {isSubmitting ? t("Saving…") : label}
        </button>
      )}
    </form.Subscribe>
  )
}

export const { useAppForm, withForm } = createFormHook({
  fieldComponents: {
    TextField,
    RichTextField,
    NumberField,
    SelectorField,
    SliderField,
    DateTimeField,
    SwitchField,
    SelectorFieldAutocomplete,
  },
  formComponents: {
    SubscribeButton,
  },
  fieldContext,
  formContext,
})
