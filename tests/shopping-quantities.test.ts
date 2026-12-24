import { describe, expect, it } from "vitest"
import { roundUnitsMultiples } from "~/app/_utils/helper"

describe("shopping pack quantities", () => {
  it.each([
    [0.1 + 0.2, 0.1, 0.3],
    [0.301, 0.1, 0.4],
    [0, 0.5, 0],
    [1.01, 0.5, 1.5],
    [2.4, 0, 2.4],
  ])("rounds %d to packs of %d", (quantity, size, expected) => {
    expect(roundUnitsMultiples(quantity, 2, size)).toBe(expected)
  })
})
