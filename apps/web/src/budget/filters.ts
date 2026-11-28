import { addDays, diffDays } from "@/sprints/sprint-utils"

export type KindFilter = "all" | "income" | "expense"

export type Period = { from?: string; to?: string }

export type TransactionFilters = {
  period: Period
  categoryIds: string[]
  placeIds: string[]
  kind: KindFilter
}

export type DayPoint = { date: string; total: number }

type DayTotal = { date?: string; total?: number }

export function fillDays(days: DayTotal[], period: Period): DayPoint[] {
  const totals = new Map<string, number>()
  let min = period.from
  let max = period.to

  for (const day of days) {
    const date = day.date!
    totals.set(date, day.total ?? 0)
    if (!period.from && (!min || date < min)) {
      min = date
    }
    if (!period.to && (!max || date > max)) {
      max = date
    }
  }

  if (!min || !max || max < min) {
    return []
  }

  const count = diffDays(min, max)
  return Array.from({ length: count + 1 }, (_, index) => {
    const date = addDays(min, index)
    return { date, total: totals.get(date) ?? 0 }
  })
}

export function runningBalance(points: DayPoint[], openingBalance: number): DayPoint[] {
  let balance = openingBalance

  return points.map((point) => {
    balance += point.total
    return { date: point.date, total: balance }
  })
}
