import { useTranslation } from "react-i18next"

import { formatAmount } from "@/budget/budget-utils"
import {
  buildStatsCategorySeries,
  buildStatsSeries,
  buildStatsSlices,
  type StatsChartContext,
} from "@/charts/catalog-stats"
import {
  buildWalletSeries,
  buildWalletSlices,
  buildWalletSplitSeries,
  type WalletChartContext,
} from "@/charts/catalog-wallet"
import { DaySeriesCard } from "@/charts/day-series-card"
import { DonutCard } from "@/charts/donut-card"
import type { ChartPresetItem } from "@/charts/types"
import { useStatFormat } from "@/stats/stat-format"

type ChartViewProps = {
  chart: ChartPresetItem
  size: "preview" | "full"
} & (
  | { page: "stats"; context: StatsChartContext }
  | { page: "wallet"; context: WalletChartContext }
)

export function ChartView(props: ChartViewProps) {
  const { i18n, t } = useTranslation()
  const statFormat = useStatFormat()
  const { chart, size } = props
  const scale = chart.xScale ?? "day"
  const curve = chart.curve ?? "monotone"
  const showValues = chart.showValues === true

  if (chart.type === "donut") {
    if (props.page === "stats") {
      const { slices, signedTotal } = buildStatsSlices(chart.metric, props.context)
      const minutes = chart.metric === "categoryMinutes"
      return (
        <DonutCard
          slices={slices}
          size={chart.size}
          centerValue={
            minutes ? statFormat.durationLines(signedTotal) : statFormat.points(signedTotal)
          }
          centerLabel={minutes ? t("stats.chart.totalDuration") : t("stats.points")}
          centerNegative={signedTotal < 0}
          formatValue={minutes ? statFormat.durationLines : statFormat.points}
        />
      )
    }

    const { slices, signedTotal } = buildWalletSlices(chart.metric, props.context)
    const format = (value: number) => formatAmount(value, i18n.language)
    const balanceMetric = chart.metric === "categoryBalance" || chart.metric === "placeBalance"
    return (
      <DonutCard
        slices={slices}
        size={chart.size}
        centerValue={format(signedTotal)}
        centerLabel={balanceMetric ? t("budget.chart.balance") : t("budget.summary.expense")}
        centerNegative={signedTotal < 0}
        formatValue={format}
      />
    )
  }

  if (props.page === "stats") {
    const format = chart.metric === "minutes" ? statFormat.duration : statFormat.points
    if (chart.type === "line" && chart.split === "category") {
      const lines = buildStatsCategorySeries(chart.metric, props.context, scale)
      const points = lines[0]?.points ?? []
      return (
        <DaySeriesCard
          chartType={chart.type}
          points={points}
          lines={lines}
          scale={scale}
          size={size}
          curve={curve}
          showValues={showValues}
          format={format}
        />
      )
    }

    const points = buildStatsSeries(chart.metric, props.context, scale)
    return (
      <DaySeriesCard
        chartType={chart.type}
        points={points}
        scale={scale}
        size={size}
        curve={curve}
        showValues={showValues}
        format={format}
      />
    )
  }

  const format = (value: number) => formatAmount(value, i18n.language)
  if (
    chart.type === "line" &&
    (chart.split === "category" || chart.split === "place") &&
    chart.metric !== "balance"
  ) {
    const lines = buildWalletSplitSeries(chart.metric, chart.split, props.context, scale)
    const points = lines[0]?.points ?? []
    return (
      <DaySeriesCard
        chartType={chart.type}
        points={points}
        lines={lines}
        scale={scale}
        size={size}
        curve={curve}
        showValues={showValues}
        format={format}
      />
    )
  }

  const points = buildWalletSeries(chart.metric, props.context, scale)
  return (
    <DaySeriesCard
      chartType={chart.type}
      points={points}
      scale={scale}
      size={size}
      curve={curve}
      showValues={showValues}
      format={format}
    />
  )
}
