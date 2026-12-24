// Local "wall clock" time arithmetic for stats: "yyyy-MM-ddTHH:mm" strings and minutes only.
// Nothing here touches Date or time zones, so an event stays at the same wall time everywhere.

export const DEFAULT_DURATION_MINUTES = 45
export const STEP_MINUTES = 15
export const MAX_DURATION_MINUTES = 1440
export const MINUTES_PER_DAY = 1440

const LOCAL_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/
const SEPARATED_TIME_PATTERN = /^(\d{1,2})[:.](\d{1,2})$/
const COMPACT_TIME_PATTERN = /^(\d{1,4})$/

function pad(value: number, length = 2) {
  return String(value).padStart(length, "0")
}

// Days since 1970-01-01 for a civil date (proleptic Gregorian).
function daysFromCivil(year: number, month: number, day: number) {
  const y = month <= 2 ? year - 1 : year
  const era = Math.floor(y / 400)
  const yoe = y - era * 400
  const mp = (month + 9) % 12
  const doy = Math.floor((153 * mp + 2) / 5) + day - 1
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy

  return era * 146097 + doe - 719468
}

function civilFromDays(days: number) {
  const z = days + 719468
  const era = Math.floor(z / 146097)
  const doe = z - era * 146097
  const yoe = Math.floor(
    (doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365
  )
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100))
  const mp = Math.floor((5 * doy + 2) / 153)
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1
  const month = mp < 10 ? mp + 3 : mp - 9
  const year = yoe + era * 400 + (month <= 2 ? 1 : 0)

  return { year, month, day }
}

export function dateToDays(date: string) {
  const [year, month, day] = date.split("-").map(Number)
  return daysFromCivil(year, month, day)
}

export function daysToDate(days: number) {
  const { year, month, day } = civilFromDays(days)
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`
}

export function shiftDate(date: string, days: number) {
  return daysToDate(dateToDays(date) + days)
}

/** Day of week with Monday = 0 … Sunday = 6. */
export function weekdayIndex(date: string) {
  return (((dateToDays(date) + 3) % 7) + 7) % 7
}

export function weekStartOf(date: string) {
  return shiftDate(date, -weekdayIndex(date))
}

/** Absolute minutes since 1970-01-01T00:00 for a "yyyy-MM-ddTHH:mm" value. */
export function toAbsoluteMinutes(local: string) {
  const match = LOCAL_PATTERN.exec(local)
  if (!match) {
    throw new Error(`Invalid local date-time: ${local}`)
  }

  const days = daysFromCivil(Number(match[1]), Number(match[2]), Number(match[3]))
  return days * MINUTES_PER_DAY + Number(match[4]) * 60 + Number(match[5])
}

export function fromAbsoluteMinutes(total: number) {
  const days = Math.floor(total / MINUTES_PER_DAY)
  const minutes = total - days * MINUTES_PER_DAY

  return `${daysToDate(days)}T${formatMinutes(minutes)}`
}

export function addMinutes(local: string, minutes: number) {
  return fromAbsoluteMinutes(toAbsoluteMinutes(local) + minutes)
}

export function endOf(startAt: string, durationMinutes: number) {
  return addMinutes(startAt, durationMinutes)
}

export function datePart(local: string) {
  return local.slice(0, 10)
}

export function timePart(local: string) {
  return local.slice(11, 16)
}

export function joinLocal(date: string, time: string) {
  return `${date}T${time}`
}

export function formatMinutes(minutes: number) {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
}

export function minutesOfDay(time: string) {
  const [hours, minutes] = time.split(":").map(Number)
  return hours * 60 + minutes
}

export function snapToStep(minutes: number, mode: "floor" | "round" = "round") {
  const steps = minutes / STEP_MINUTES
  return (mode === "floor" ? Math.floor(steps) : Math.round(steps)) * STEP_MINUTES
}

/** Parses "9", "9:30", "0930", "9.30" into "HH:mm" snapped to 15 minutes, or null if invalid. */
export function parseTimeInput(text: string) {
  const trimmed = text.trim()
  let hours: number
  let minutes: number

  const separated = SEPARATED_TIME_PATTERN.exec(trimmed)
  const compact = COMPACT_TIME_PATTERN.exec(trimmed)
  if (separated) {
    hours = Number(separated[1])
    minutes = Number(separated[2])
  } else if (compact) {
    const digits = compact[1]
    hours = Number(digits.length <= 2 ? digits : digits.slice(0, -2))
    minutes = digits.length <= 2 ? 0 : Number(digits.slice(-2))
  } else {
    return null
  }

  if (hours > 23 || minutes > 59) {
    return null
  }

  const snapped = Math.min(snapToStep(hours * 60 + minutes), MINUTES_PER_DAY - STEP_MINUTES)
  return formatMinutes(snapped)
}

/**
 * Duration between two times of day. An end that is not later than the start belongs to the next day,
 * so 23:00–07:00 is 8 hours and 09:00–09:00 is 24 hours.
 */
export function durationBetween(startTime: string, endTime: string) {
  const start = minutesOfDay(startTime)
  const end = minutesOfDay(endTime)

  return end > start ? end - start : end + MINUTES_PER_DAY - start
}

export function isNextDay(startAt: string, durationMinutes: number) {
  return datePart(endOf(startAt, durationMinutes)) !== datePart(startAt)
}

export function formatDuration(
  minutes: number,
  labels: {
    hours: (count: number) => string
    minutes: (count: number) => string
  }
) {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60

  if (hours > 0 && rest > 0) {
    return `${labels.hours(hours)} ${labels.minutes(rest)}`
  }

  return hours > 0 ? labels.hours(hours) : labels.minutes(rest)
}

export function formatDurationLines(
  minutes: number,
  labels: {
    hours: (count: number) => string
    minutes: (count: number) => string
  }
) {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60

  if (hours > 0 && rest > 0) {
    return `${labels.hours(hours)}\n${labels.minutes(rest)}`
  }

  return hours > 0 ? labels.hours(hours) : labels.minutes(rest)
}

export type DaySegment = {
  date: string
  startMinute: number
  endMinute: number
  continuesBefore: boolean
  continuesAfter: boolean
}

/** Splits an event at midnight; each segment belongs to exactly one day. */
export function splitByMidnight(startAt: string, durationMinutes: number): DaySegment[] {
  const start = toAbsoluteMinutes(startAt)
  const end = start + durationMinutes
  const segments: DaySegment[] = []
  let cursor = start

  while (cursor < end) {
    const day = Math.floor(cursor / MINUTES_PER_DAY)
    const dayEnd = (day + 1) * MINUTES_PER_DAY
    const segmentEnd = Math.min(end, dayEnd)

    segments.push({
      date: daysToDate(day),
      startMinute: cursor - day * MINUTES_PER_DAY,
      endMinute: segmentEnd - day * MINUTES_PER_DAY,
      continuesBefore: cursor > start,
      continuesAfter: segmentEnd < end,
    })
    cursor = segmentEnd
  }

  return segments
}

/** True if the event overlaps [from 00:00, to + 1 day 00:00). */
export function overlapsPeriod(startAt: string, durationMinutes: number, from: string, to: string) {
  const start = toAbsoluteMinutes(startAt)
  const end = start + durationMinutes
  const periodStart = dateToDays(from) * MINUTES_PER_DAY
  const periodEnd = (dateToDays(to) + 1) * MINUTES_PER_DAY

  return end > periodStart && start < periodEnd
}

export function compareLocal(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0
}

export function withDate(startAt: string, date: string) {
  return joinLocal(date, timePart(startAt))
}

export function withTime(startAt: string, time: string) {
  return joinLocal(datePart(startAt), time)
}

/** Duration of an event that starts at `startAt` and ends at `endTime` on the same or the next day. */
export function durationUntil(startAt: string, endTime: string) {
  return durationBetween(timePart(startAt), endTime)
}
