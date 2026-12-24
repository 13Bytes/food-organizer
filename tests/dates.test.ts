import { describe, expect, it } from "vitest"
import {
  addCalendarDays,
  dateKeyInZone,
  dateRangeForDays,
  formatDateTimeInput,
  localDateTimeToInstant,
} from "~/lib/dates"

describe("household calendar dates", () => {
  it("round-trips an edited meal independently of the browser/server time zone", () => {
    const value = localDateTimeToInstant("2026-09-05T18:30", "Europe/Berlin")
    expect(value.toISOString()).toBe("2026-09-05T16:30:00.000Z")
    expect(formatDateTimeInput(value, "Europe/Berlin")).toBe("2026-09-05T18:30")
    expect(formatDateTimeInput(value, "America/Vancouver")).toBe(
      "2026-09-05T09:30",
    )
  })
  it("uses a 23-hour spring day and a 25-hour autumn day", () => {
    const spring = dateRangeForDays("2026-03-29", 1, "Europe/Berlin")
    const autumn = dateRangeForDays("2026-10-25", 1, "Europe/Berlin")
    expect((spring.end.getTime() - spring.start.getTime()) / 3_600_000).toBe(23)
    expect((autumn.end.getTime() - autumn.start.getTime()) / 3_600_000).toBe(25)
  })
  it("rejects nonexistent times and picks the earlier repeated time", () => {
    expect(() =>
      localDateTimeToInstant("2026-03-29T02:30", "Europe/Berlin"),
    ).toThrow("does not exist")
    expect(
      localDateTimeToInstant("2026-10-25T02:30", "Europe/Berlin").toISOString(),
    ).toBe("2026-10-25T00:30:00.000Z")
  })
  it("keeps adjacent weeks contiguous when a zone skips midnight", () => {
    const zone = "America/Santiago"
    const previous = dateRangeForDays("2024-09-01", 7, zone)
    const next = dateRangeForDays("2024-09-08", 7, zone)
    expect(next.start).toEqual(previous.end)
    expect(formatDateTimeInput(next.start, zone)).toBe("2024-09-08T01:00")
    expect(() => localDateTimeToInstant("2024-09-08T00:15", zone)).toThrow(
      "does not exist",
    )
  })
  it("rejects invalid calendar ranges instead of rolling over the date", () => {
    expect(() => dateRangeForDays("2026-02-30", 7, "UTC")).toThrow()
    expect(() => dateRangeForDays("2026-02-01", 7, "America/Missing")).toThrow()
    expect(() => dateRangeForDays("9999-12-30", 7, "UTC")).toThrow()
  })
  it("handles local dates near UTC midnight and month boundaries", () => {
    expect(
      dateKeyInZone(new Date("2026-09-06T01:00:00Z"), "America/Vancouver"),
    ).toBe("2026-09-05")
    expect(addCalendarDays("2026-01-31", 1)).toBe("2026-02-01")
    expect(() => addCalendarDays("2026-02-30", 1)).toThrow()
    expect(() => localDateTimeToInstant("2026-02-30T12:00", "UTC")).toThrow()
  })
})
