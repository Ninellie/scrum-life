import type { KindFilter, TransactionFilters } from "@/budget/filters"

const VERSION = "v1"
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const KINDS: readonly KindFilter[] = ["all", "income", "expense"]

function storageKey(userId: string) {
  return `wallet-filters:${VERSION}:${userId}`
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string")
}

function isOptionalDate(value: unknown): value is string | undefined {
  return value === undefined || (typeof value === "string" && DATE_PATTERN.test(value))
}

function parseFilters(value: unknown): TransactionFilters | null {
  if (typeof value !== "object" || value === null) {
    return null
  }

  const { period, categoryIds, placeIds, kind } = value as Record<string, unknown>
  if (typeof period !== "object" || period === null) {
    return null
  }

  const { from, to } = period as Record<string, unknown>
  if (
    !isOptionalDate(from) ||
    !isOptionalDate(to) ||
    !isStringArray(categoryIds) ||
    !isStringArray(placeIds) ||
    !KINDS.includes(kind as KindFilter)
  ) {
    return null
  }

  return { period: { from, to }, categoryIds, placeIds, kind: kind as KindFilter }
}

export function loadWalletFilters(userId: string | undefined): TransactionFilters | null {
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

export function saveWalletFilters(userId: string | undefined, filters: TransactionFilters) {
  if (!userId) {
    return
  }

  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(filters))
  } catch {
    // Storage is unavailable or full; filters stay in memory only.
  }
}
