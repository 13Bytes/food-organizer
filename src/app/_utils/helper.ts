export const roundUnits = (value: number, precision: number) => {
  return Math.round(value * Math.pow(10, precision)) / Math.pow(10, precision)
}

export const roundUnitsMultiples = (
  value: number,
  precision: number,
  multiples: number,
) => {
  const count = Math.ceil(value / multiples) * multiples
  const rounded =
    Math.round(count * Math.pow(10, precision)) / Math.pow(10, precision)
  return rounded
}
