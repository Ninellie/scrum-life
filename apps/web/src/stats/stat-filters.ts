import type { Period } from "@/budget/filters"
import { parseViewPeriod, type ViewPeriod } from "@/charts/view-period"

export type StatFilters = {
  period: ViewPeriod
  categoryIds: string[]
  uncategorized: boolean
}

/** Filters with the period resolved to concrete dates, as sent to the API. */
export type ResolvedStatFilters = {
  period: Period
  categoryIds: string[]
  uncategorized: boolean
}

export const DEFAULT_STAT_FILTERS: StatFilters = {
  period: { kind: "currentSprint" },
  categoryIds: [],
  uncategorized: false,
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string")
}

export function parseStatFilters(value: unknown): StatFilters | null {
  if (typeof value !== "object" || value === null) {
    return null
  }

  const { period, categoryIds, uncategorized } = value as Record<string, unknown>
  const parsedPeriod = parseViewPeriod(period)
  if (!parsedPeriod || !isStringArray(categoryIds) || typeof uncategorized !== "boolean") {
    return null
  }

  return { period: parsedPeriod, categoryIds, uncategorized }
}
