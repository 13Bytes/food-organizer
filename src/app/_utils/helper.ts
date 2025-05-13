import EventEmitter, { on } from "events";

export const roundUnits = (value: number, precision: number) => {
  return Math.round(value * Math.pow(10, precision)) / Math.pow(10, precision)
}

export const roundUnitsMultiples = (value: number, precision: number, multiples:number) => {
  const count = Math.ceil(value / multiples) * multiples
  const rounded = Math.round(count * Math.pow(10, precision)) / Math.pow(10, precision)
  return rounded
}

// eslint-disable-next-line  @typescript-eslint/no-explicit-any
type EventMap<T> = Record<keyof T, any[]>;
export class IterableEventEmitter<T extends EventMap<T>> extends EventEmitter<T> {
  toIterable<TEventName extends keyof T & string>(
    eventName: TEventName,
    opts?: NonNullable<Parameters<typeof on>[2]>,
  ): AsyncIterable<T[TEventName]> {
    // eslint-disable-next-line  @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-explicit-any
    return on(this as any, eventName, opts) as any;
  }
}
