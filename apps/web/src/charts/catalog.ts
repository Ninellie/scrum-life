import type { ChartPresetItem, ChartType, MetricDescriptor } from "@/charts/types"
import { STATS_METRICS } from "@/charts/catalog-stats"
import { WALLET_METRICS } from "@/charts/catalog-wallet"
import type { PresetPage } from "@/charts/use-page-preset"

export function catalogOf(page: PresetPage): MetricDescriptor[] {
  return page === "stats" ? STATS_METRICS : WALLET_METRICS
}

export function metricsForType(page: PresetPage, type: ChartType): MetricDescriptor[] {
  const kind = type === "donut" ? "slice" : "series"
  return catalogOf(page).filter((metric) => metric.kind === kind)
}

export function catalogPairs(page: PresetPage): { type: ChartType; metric: string }[] {
  const pairs: { type: ChartType; metric: string }[] = []
  for (const metric of catalogOf(page)) {
    if (metric.kind === "series") {
      pairs.push({ type: "line", metric: metric.id }, { type: "bar", metric: metric.id })
    } else {
      pairs.push({ type: "donut", metric: metric.id })
    }
  }

  return pairs
}

export function catalogSize(page: PresetPage) {
  return catalogPairs(page).length
}

export function pairKey(type: ChartType, metric: string) {
  return `${type}:${metric}`
}

export function usedPairs(charts: ChartPresetItem[]) {
  return new Set(charts.map((chart) => pairKey(chart.type, chart.metric)))
}

export function metricTitleKey(page: PresetPage, metricId: string) {
  return catalogOf(page).find((metric) => metric.id === metricId)?.titleKey ?? metricId
}

export function newChartId() {
  return crypto.randomUUID()
}

export function createChart(type: ChartType, metric: string): ChartPresetItem {
  return {
    id: newChartId(),
    type,
    metric,
    xScale: type === "donut" ? null : "day",
    split: type === "line" ? "none" : null,
    size: type === "donut" ? "large" : "medium",
    curve: type === "line" ? "monotone" : null,
    showValues: type === "line" ? false : null,
  }
}
