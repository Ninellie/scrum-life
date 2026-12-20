import { weekStartOf } from "@/stats/stat-time"
import type { SeriesPoint, XScale } from "@/charts/types"

function monthStartOf(date: string) {
  return `${date.slice(0, 7)}-01`
}

/**
 * Aggregates daily points into weeks or months.
 * `mode: "sum"` adds the values that fall in a bucket (totals like net/income/expense/minutes).
 * `mode: "last"` keeps the value of the last day in the bucket (running totals like balance).
 * Points must be sorted ascending by date; `day` scale returns them unchanged.
 */
export function aggregateByScale(
  points: SeriesPoint[],
  scale: XScale,
  mode: "sum" | "last" = "sum"
): SeriesPoint[] {
  if (scale === "day" || points.length === 0) {
    return points
  }

  const bucketOf = scale === "week" ? weekStartOf : monthStartOf
  const totals = new Map<string, number>()
  const order: string[] = []

  for (const point of points) {
    const key = bucketOf(point.date)
    if (!totals.has(key)) {
      order.push(key)
      totals.set(key, point.value)
    } else if (mode === "sum") {
      totals.set(key, totals.get(key)! + point.value)
    } else {
      totals.set(key, point.value)
    }
  }

  return order.map((date) => ({ date, value: totals.get(date)! }))
}
