import type { Period } from "@/budget/filters"

export type StatPeriod = { kind: "currentSprint" } | { kind: "dates"; from?: string; to?: string }

export type StatFilters = {
  period: StatPeriod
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

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string")
}

function isOptionalDate(value: unknown): value is string | undefined {
  return value === undefined || (typeof value === "string" && DATE_PATTERN.test(value))
}

function parsePeriod(value: unknown): StatPeriod | null {
  if (typeof value !== "object" || value === null) {
    return null
  }

  const { kind, from, to } = value as Record<string, unknown>
  if (kind === "currentSprint") {
    return { kind }
  }

  if (kind === "dates" && isOptionalDate(from) && isOptionalDate(to)) {
    return { kind, from, to }
  }

  return null
}

export function parseStatFilters(value: unknown): StatFilters | null {
  if (typeof value !== "object" || value === null) {
    return null
  }

  const { period, categoryIds, uncategorized } = value as Record<string, unknown>
  const parsedPeriod = parsePeriod(period)
  if (!parsedPeriod || !isStringArray(categoryIds) || typeof uncategorized !== "boolean") {
    return null
  }

  return { period: parsedPeriod, categoryIds, uncategorized }
}
