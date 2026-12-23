export const roundUnits = (value: number, precision: number) => {
  return Math.round(value * Math.pow(10, precision)) / Math.pow(10, precision)
}

export const roundUnitsMultiples = (
  value: number,
  precision: number,
  multiples: number,
) => {
  // Floating point sums such as 0.1 + 0.2 must not add an extra pack.
  if (!Number.isFinite(multiples) || multiples <= 0)
    return roundUnits(value, precision)
  const packs = value / multiples
  const nearest = Math.round(packs)
  const count =
    (nearest > 0 && Math.abs(packs - nearest) <= Number.EPSILON * packs * 8
      ? nearest
      : Math.ceil(packs)) * multiples
  const rounded =
    Math.round(count * Math.pow(10, precision)) / Math.pow(10, precision)
  return rounded
}
