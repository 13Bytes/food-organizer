import { useStore } from "@tanstack/react-form";
import { useId } from "react";
import { useFieldContext } from "~/server/forms/forms";
import { FieldErrors } from "../requestState";

export default function SliderField({label, min, max, step = 1}: {label: string; min: number; max: number; step?: number}) {
  const field = useFieldContext<number>();
  const id = useId();
  const errors = useStore(field.store, state => state.meta.errors as unknown[]);
  return <div className="my-4">
    <div className="mb-2 flex items-center justify-between gap-3">
      <label htmlFor={id} className="font-medium">{label}</label>
      <input id={id} type="number" className="input w-24" min={min} max={max} step={step}
        value={Number.isFinite(field.state.value) ? field.state.value : ""} onBlur={field.handleBlur}
        aria-invalid={errors.length > 0} aria-describedby={errors.length ? id+"-errors" : undefined}
        onChange={e => field.handleChange(e.target.valueAsNumber)} />
    </div>
    <input type="range" className="range w-full" aria-label={label+" slider"} min={min} max={max} step={step}
      value={Number.isFinite(field.state.value) ? field.state.value : min} onBlur={field.handleBlur} onChange={e => field.handleChange(e.target.valueAsNumber)} />
    <FieldErrors id={id+"-errors"} errors={errors} />
  </div>;
}
