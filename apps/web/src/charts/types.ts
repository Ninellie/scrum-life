export type ChartType = "line" | "bar" | "donut"
export type XScale = "day" | "week" | "month"

export type ChartPresetItem = {
  id: string
  type: ChartType
  metric: string
  xScale: XScale | null
  expanded: boolean
}

export type SeriesPoint = { date: string; value: number }

export type SliceDatum = {
  id: string
  name: string
  value: number
  color: string
  hatched?: boolean
}

/** Static catalog entry: identifies a metric and whether it feeds a time series (line/bar) or
 * slices (donut). The title is resolved via i18n at render time from `titleKey`. */
export type MetricDescriptor = {
  id: string
  kind: "series" | "slice"
  titleKey: string
}
