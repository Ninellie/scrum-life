import { dateToDays, daysToDate } from "@/stats/stat-time"

/** The calendar scrolls over a fixed (very long) strip of days; this is its first day, a Monday. */
export const CALENDAR_START = "1990-01-01"
export const CALENDAR_DAYS = 30000

const START_DAYS = dateToDays(CALENDAR_START)

export function indexOfDate(date: string) {
  return dateToDays(date) - START_DAYS
}

export function dateOfIndex(index: number) {
  return daysToDate(START_DAYS + index)
}
