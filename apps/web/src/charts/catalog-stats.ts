import { fillDays, type Period } from "@/budget/filters"
import { aggregateByScale } from "@/charts/aggregate"
import type { MetricDescriptor, SeriesPoint, SliceDatum, XScale } from "@/charts/types"
import { NEUTRAL_COLOR } from "@/lib/category-colors"
import type { StatCategory, StatsSummary } from "@/stats/use-stats"

export const STATS_METRICS: MetricDescriptor[] = [
  { id: "useful", kind: "series", titleKey: "stats.chart.useful" },
  { id: "real", kind: "series", titleKey: "stats.chart.real" },
  { id: "minutes", kind: "series", titleKey: "charts.metric.minutes" },
  { id: "categoryMinutes", kind: "slice", titleKey: "charts.metric.categoryMinutes" },
  { id: "categoryPoints", kind: "slice", titleKey: "charts.metric.categoryPoints" },
  { id: "categoryUsefulPoints", kind: "slice", titleKey: "charts.metric.categoryUsefulPoints" },
]

export type StatsChartContext = {
  summary: StatsSummary | undefined
  period: Period
  categories: StatCategory[]
  names: Map<string, string>
  colorOf: (id: string | null) => string
  uncategorizedLabel: string
}

function toSeries(days: { date?: string; total?: number }[], period: Period): SeriesPoint[] {
  return fillDays(days, period).map((point) => ({ date: point.date, value: point.total }))
}

export function buildStatsSeries(
  metric: string,
  context: StatsChartContext,
  scale: XScale
): SeriesPoint[] {
  const days = context.summary?.days ?? []
  const points =
    metric === "useful"
      ? toSeries(
          days.map((day) => ({ date: day.date, total: day.usefulPoints })),
          context.period
        )
      : metric === "real"
        ? toSeries(
            days.map((day) => ({ date: day.date, total: day.realPoints })),
            context.period
          )
        : toSeries(
            days.map((day) => ({ date: day.date, total: day.minutes })),
            context.period
          )

  return aggregateByScale(points, scale, "sum")
}

function categoryName(context: StatsChartContext, categoryId: string | null | undefined) {
  return categoryId ? (context.names.get(categoryId) ?? "…") : context.uncategorizedLabel
}

export type StatsSliceResult = {
  slices: SliceDatum[]
  signedTotal: number
}

export function buildStatsSlices(metric: string, context: StatsChartContext): StatsSliceResult {
  const rows = context.summary?.categories ?? []
  const multipliers = new Map(
    context.categories.map((category) => [category.id!, category.multiplier ?? 0])
  )

  if (metric === "categoryMinutes") {
    const slices = rows
      .filter((row) => (row.minutes ?? 0) > 0)
      .map((row) => ({
        id: row.categoryId ?? "none",
        name: categoryName(context, row.categoryId),
        value: row.minutes ?? 0,
        color: context.colorOf(row.categoryId ?? null),
      }))
    return {
      slices,
      signedTotal: slices.reduce((sum, slice) => sum + slice.value, 0),
    }
  }

  const usefulOnly = metric === "categoryUsefulPoints"
  const slices: SliceDatum[] = []
  let signedTotal = 0

  for (const row of rows) {
    const points = row.points ?? 0
    if (points === 0) {
      continue
    }

    if (usefulOnly) {
      const multiplier = row.categoryId ? (multipliers.get(row.categoryId) ?? 0) : 0
      if (multiplier <= 0 || points <= 0) {
        continue
      }
    }

    signedTotal += points
    slices.push({
      id: `${row.categoryId ?? "none"}:${points < 0 ? "neg" : "pos"}`,
      name: categoryName(context, row.categoryId),
      value: points,
      color: context.colorOf(row.categoryId ?? null) || NEUTRAL_COLOR,
      hatched: points < 0,
    })
  }

  return { slices, signedTotal }
}
