export type ViewPeriod =
  | { kind: "currentSprint" }
  | { kind: "previousSprint" }
  | { kind: "nextSprint" }
  | { kind: "dates"; from?: string; to?: string }

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

function isOptionalDate(value: unknown): value is string | undefined {
  return value === undefined || (typeof value === "string" && DATE_PATTERN.test(value))
}

export function parseViewPeriod(value: unknown): ViewPeriod | null {
  if (typeof value !== "object" || value === null) {
    return null
  }

  const { kind, from, to } = value as Record<string, unknown>
  if (kind === "currentSprint" || kind === "previousSprint" || kind === "nextSprint") {
    return { kind }
  }

  if (kind === "dates" && isOptionalDate(from) && isOptionalDate(to)) {
    return { kind, from, to }
  }

  if (kind === undefined && isOptionalDate(from) && isOptionalDate(to)) {
    return { kind: "dates", from, to }
  }

  return null
}

export function isRelativePeriod(period: ViewPeriod): period is Exclude<ViewPeriod, { kind: "dates" }> {
  return period.kind !== "dates"
}

export function relativeOffset(period: Exclude<ViewPeriod, { kind: "dates" }>): -1 | 0 | 1 {
  if (period.kind === "previousSprint") {
    return -1
  }

  if (period.kind === "nextSprint") {
    return 1
  }

  return 0
}
