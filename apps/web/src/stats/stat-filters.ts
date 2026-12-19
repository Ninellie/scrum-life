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
