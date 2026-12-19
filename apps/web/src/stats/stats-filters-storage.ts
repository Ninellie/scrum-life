import type { StatFilters, StatPeriod } from "@/stats/stat-filters"

const VERSION = "v1"
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

function storageKey(userId: string) {
  return `stats-filters:${VERSION}:${userId}`
}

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

function parseFilters(value: unknown): StatFilters | null {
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

export function loadStatFilters(userId: string | undefined): StatFilters | null {
  if (!userId) {
    return null
  }

  try {
    const raw = localStorage.getItem(storageKey(userId))
    return raw ? parseFilters(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

export function saveStatFilters(userId: string | undefined, filters: StatFilters) {
  if (!userId) {
    return
  }

  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(filters))
  } catch {
    // Storage is unavailable or full; filters stay in memory only.
  }
}
