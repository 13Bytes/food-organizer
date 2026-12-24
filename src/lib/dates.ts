const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/
const LOCAL_DATETIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/

export function isValidTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value }).format()
    return true
  } catch {
    return false
  }
}

// A single request can format dozens of meals and probe offsets around both
// ends of the week. Bound the cache shared by households on the server.
const wallClocks = new Map<string, Intl.DateTimeFormat>()
function wallClock(timeZone: string) {
  const cached = wallClocks.get(timeZone)
  if (cached) return cached
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
  if (wallClocks.size >= 64) wallClocks.clear()
  wallClocks.set(timeZone, formatter)
  return formatter
}

export function formatDateTimeInput(date: Date, timeZone: string): string {
  const parts = wallClock(timeZone).formatToParts(date)
  const part = (name: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === name)?.value ?? ""
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`
}

export function dateKeyInZone(date: Date, timeZone: string): string {
  return formatDateTimeInput(date, timeZone).slice(0, 10)
}

class SkippedTimeError extends Error {}

/** Parse a wall-clock value in a named zone. Reject skipped DST times;
 * for repeated autumn times choose the earlier occurrence deterministically. */
export function localDateTimeToInstant(value: string, timeZone: string): Date {
  const match = LOCAL_DATETIME.exec(value)
  if (!match || !isValidTimeZone(timeZone))
    throw new Error("Choose a valid date, time, and time zone.")
  const [, year, month, day, hour, minute] = match
  const utc = Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
  )
  if (new Date(utc).toISOString().slice(0, 16) !== value)
    throw new Error("Choose a valid date and time.")
  const candidates = new Set<number>()
  // Sample offsets on either side of a transition. This also handles half-hour DST.
  for (const hours of [-36, -12, 0, 12, 36]) {
    const sample = utc + hours * 3_600_000
    const wall = formatDateTimeInput(new Date(sample), timeZone)
    const offset = Date.parse(`${wall}:00Z`) - sample
    const candidate = utc - offset
    if (formatDateTimeInput(new Date(candidate), timeZone) === value)
      candidates.add(candidate)
  }
  if (!candidates.size)
    throw new SkippedTimeError(
      "This time does not exist because the clocks move forward. Choose another time.",
    )
  return new Date(Math.min(...candidates))
}

export function addCalendarDays(dateKey: string, days: number): string {
  if (!DATE_KEY.test(dateKey) || !Number.isInteger(days))
    throw new Error("Invalid calendar date.")
  const date = new Date(`${dateKey}T12:00:00Z`)
  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== dateKey
  )
    throw new Error("Invalid calendar date.")
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

function dayBoundary(key: string, timeZone: string) {
  try {
    return localDateTimeToInstant(`${key}T00:00`, timeZone)
  } catch (error) {
    // In zones such as America/Santiago, a spring transition can skip
    // midnight. Find the first real minute of this date (or the next date
    // if the entire day was skipped), without accepting invalid meal times.
    if (!(error instanceof SkippedTimeError)) throw error
    const midnight = Date.parse(`${key}T00:00:00Z`) / 60_000
    let low = midnight - 24 * 60
    let high = midnight + 24 * 60
    while (low < high) {
      const mid = Math.floor((low + high) / 2)
      if (dateKeyInZone(new Date(mid * 60_000), timeZone) < key) low = mid + 1
      else high = mid
    }
    return new Date(low * 60_000)
  }
}

export function dateRangeForDays(
  startDateKey: string,
  days: number,
  timeZone: string,
) {
  if (days < 1 || days > 366)
    throw new Error("Choose a date range between 1 and 366 days.")
  const endDateKey = addCalendarDays(startDateKey, days)
  if (!DATE_KEY.test(endDateKey)) throw new Error("Invalid calendar date.")
  return {
    start: dayBoundary(startDateKey, timeZone),
    end: dayBoundary(endDateKey, timeZone),
  }
}
