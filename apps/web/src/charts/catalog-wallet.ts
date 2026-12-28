import { fillDays, runningBalance, type Period } from "@/budget/filters"
import type { components } from "@/api/schema"
import { aggregateByScale } from "@/charts/aggregate"
import type { MetricDescriptor, SeriesLine, SeriesPoint, SliceDatum, XScale } from "@/charts/types"
import { CATEGORY_PALETTE, NEUTRAL_COLOR } from "@/lib/category-colors"

export type BudgetSummary = components["schemas"]["BudgetSummaryDto"]

export const WALLET_METRICS: MetricDescriptor[] = [
  { id: "balance", kind: "series", titleKey: "budget.chart.balanceByDay" },
  { id: "net", kind: "series", titleKey: "budget.chart.netByDay" },
  { id: "expense", kind: "series", titleKey: "charts.metric.expense" },
  { id: "income", kind: "series", titleKey: "charts.metric.income" },
  { id: "categoryBalance", kind: "slice", titleKey: "charts.metric.categoryBalance" },
  { id: "placeBalance", kind: "slice", titleKey: "charts.metric.placeBalance" },
  { id: "categoryExpense", kind: "slice", titleKey: "charts.metric.categoryExpense" },
  { id: "placeExpense", kind: "slice", titleKey: "charts.metric.placeExpense" },
]

export type WalletChartContext = {
  summary: BudgetSummary | undefined
  period: Period
  categoryNames: Map<string, string>
  placeNames: Map<string, string>
  categoryOrder: string[]
  placeOrder: string[]
  categoryColor: (id: string) => string
  noPlaceLabel: string
}

function filled(
  days: { date?: string; total?: number }[],
  period: Period
): SeriesPoint[] {
  return fillDays(days, period).map((point) => ({ date: point.date, value: point.total }))
}

export function buildWalletSeries(
  metric: string,
  context: WalletChartContext,
  scale: XScale
): SeriesPoint[] {
  const days = context.summary?.days ?? []

  if (metric === "balance") {
    const net = fillDays(days, context.period)
    const balance = runningBalance(net, context.summary?.openingBalance ?? 0).map((point) => ({
      date: point.date,
      value: point.total,
    }))
    return aggregateByScale(balance, scale, "last")
  }

  const field = metric === "expense" ? "expense" : metric === "income" ? "income" : "total"
  const points = filled(
    days.map((day) => ({ date: day.date, total: day[field] })),
    context.period
  )
  return aggregateByScale(points, scale, "sum")
}

function splitDayValue(metric: string, row: { income?: number; expense?: number }) {
  if (metric === "expense") {
    return row.expense ?? 0
  }
  if (metric === "income") {
    return row.income ?? 0
  }
  return (row.income ?? 0) - (row.expense ?? 0)
}

function placeKey(placeId: string | null | undefined) {
  return placeId ?? "none"
}

export function buildWalletSplitSeries(
  metric: string,
  split: "category" | "place",
  context: WalletChartContext,
  scale: XScale
): SeriesLine[] {
  const totals = new Map<string, Map<string, number>>()
  const rows =
    split === "category"
      ? (context.summary?.categoryDays ?? []).map((row) => ({
          id: row.categoryId!,
          date: row.date!,
          value: splitDayValue(metric, row),
        }))
      : (context.summary?.placeDays ?? []).map((row) => ({
          id: placeKey(row.placeId),
          date: row.date!,
          value: splitDayValue(metric, row),
        }))

  for (const row of rows) {
    const byDate = totals.get(row.id) ?? new Map<string, number>()
    byDate.set(row.date, (byDate.get(row.date) ?? 0) + row.value)
    totals.set(row.id, byDate)
  }

  const preferred = split === "category" ? context.categoryOrder : context.placeOrder
  const orderedIds = [
    ...preferred.filter((id) => totals.has(id)),
    ...[...totals.keys()].filter((id) => id !== "none" && !preferred.includes(id)),
    ...(totals.has("none") ? ["none"] : []),
  ]
  const placeIds = [
    ...new Set((context.summary?.placeDays ?? []).map((row) => placeKey(row.placeId))),
  ]
  const placeColor = (id: string) =>
    id === "none" ? NEUTRAL_COLOR : CATEGORY_PALETTE[placeIds.indexOf(id) % CATEGORY_PALETTE.length]
  const dayAxis = filled(
    (context.summary?.days ?? []).map((day) => ({ date: day.date, total: 0 })),
    context.period
  )

  return orderedIds.flatMap((id) => {
    const byDate = totals.get(id)!
    const daily = dayAxis.map((point) => ({
      date: point.date,
      value: byDate.get(point.date) ?? 0,
    }))
    const points = aggregateByScale(daily, scale, "sum")
    if (points.every((point) => point.value === 0)) {
      return []
    }

    if (split === "category") {
      return [
        {
          id,
          name: context.categoryNames.get(id) ?? "…",
          color: context.categoryColor(id),
          points,
        },
      ]
    }

    return [
      {
        id,
        name: id === "none" ? context.noPlaceLabel : (context.placeNames.get(id) ?? "…"),
        color: placeColor(id),
        points,
      },
    ]
  })
}

type NamedTotal = {
  id: string
  name: string
  type?: "income" | "expense"
  total: number
  color: string
}

function groupBalance(rows: NamedTotal[]): SliceDatum[] {
  const byId = new Map<string, { name: string; color: string; income: number; expense: number }>()

  for (const row of rows) {
    const current = byId.get(row.id) ?? {
      name: row.name,
      color: row.color,
      income: 0,
      expense: 0,
    }
    if (row.type === "income") {
      current.income += row.total
    } else {
      current.expense += row.total
    }
    byId.set(row.id, current)
  }

  const slices: SliceDatum[] = []
  for (const [id, row] of byId) {
    if (row.expense > 0) {
      slices.push({
        id: `${id}:expense`,
        name: row.name,
        value: row.expense,
        color: row.color,
      })
    }
    if (row.income > 0) {
      slices.push({
        id: `${id}:income`,
        name: row.name,
        value: row.income,
        color: row.color,
        hatched: true,
      })
    }
  }

  return slices
}

function expenseSlices(rows: NamedTotal[]): SliceDatum[] {
  return rows
    .filter((row) => row.type === "expense" && row.total > 0)
    .map((row) => ({
      id: row.id,
      name: row.name,
      value: row.total,
      color: row.color,
    }))
}

export type WalletSliceResult = {
  slices: SliceDatum[]
  signedTotal: number
}

export function buildWalletSlices(metric: string, context: WalletChartContext): WalletSliceResult {
  const categories = (context.summary?.categories ?? []).map((row) => ({
    id: row.categoryId!,
    name: context.categoryNames.get(row.categoryId!) ?? "…",
    type: row.type,
    total: row.total ?? 0,
    color: context.categoryColor(row.categoryId!),
  }))
  const placeIds = [
    ...new Set((context.summary?.places ?? []).map((row) => row.placeId ?? "none")),
  ]
  const placeColor = (id: string) =>
    id === "none" ? NEUTRAL_COLOR : CATEGORY_PALETTE[placeIds.indexOf(id) % CATEGORY_PALETTE.length]
  const places = (context.summary?.places ?? []).map((row) => {
    const id = row.placeId ?? "none"
    return {
      id,
      name: row.placeId ? (context.placeNames.get(row.placeId) ?? "…") : context.noPlaceLabel,
      type: row.type,
      total: row.total ?? 0,
      color: placeColor(id),
    }
  })

  const slices =
    metric === "categoryBalance"
      ? groupBalance(categories)
      : metric === "placeBalance"
        ? groupBalance(places)
        : metric === "categoryExpense"
          ? expenseSlices(categories)
          : expenseSlices(places)

  const signedTotal =
    metric === "categoryBalance" || metric === "placeBalance"
      ? (context.summary?.balance ?? 0)
      : slices.reduce((sum, slice) => sum + slice.value, 0)

  return { slices, signedTotal }
}
