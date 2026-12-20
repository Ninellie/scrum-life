import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, XAxis, YAxis } from "recharts"
import { useTranslation } from "react-i18next"

import { formatDateDotted } from "@/budget/budget-utils"
import type { SeriesPoint, XScale } from "@/charts/types"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"

const CHART_CONFIG: ChartConfig = {}

function formatTick(date: string, scale: XScale) {
  const dotted = formatDateDotted(date)
  return scale === "month" ? dotted.slice(3) : dotted.slice(0, 5)
}

type DaySeriesCardProps = {
  chartType: "line" | "bar"
  points: SeriesPoint[]
  scale: XScale
  size: "preview" | "full"
  format: (value: number) => string
}

export function DaySeriesCard({ chartType, points, scale, size, format }: DaySeriesCardProps) {
  const { i18n, t } = useTranslation()
  const preview = size === "preview"
  const data = points.map((point) => ({ date: point.date, total: point.value }))

  if (points.length === 0) {
    return (
      <p className="flex size-full items-center px-3 text-sm text-muted-foreground">
        {t("budget.noData")}
      </p>
    )
  }

  const axes = preview ? null : (
    <>
      <CartesianGrid vertical={false} />
      <XAxis
        dataKey="date"
        tickLine={false}
        axisLine={false}
        minTickGap={36}
        tickMargin={6}
        tickFormatter={(date: string) => formatTick(date, scale)}
      />
      <YAxis
        width={52}
        tickLine={false}
        axisLine={false}
        tickFormatter={(value: number) =>
          new Intl.NumberFormat(i18n.language, { notation: "compact" }).format(value)
        }
      />
    </>
  )

  const tooltip = (
    <ChartTooltip
      content={
        <ChartTooltipContent
          hideIndicator
          labelFormatter={(_, payload) =>
            formatDateDotted((payload[0]?.payload as { date: string }).date)
          }
          formatter={(value) => (
            <span className="font-mono font-medium tabular-nums">{format(Number(value))}</span>
          )}
        />
      }
    />
  )

  return (
    <ChartContainer config={CHART_CONFIG} className="aspect-auto size-full">
      {chartType === "bar" ? (
        <BarChart data={data} margin={{ top: 4, right: preview ? 4 : 12, bottom: 0, left: 0 }}>
          {axes}
          {tooltip}
          <ReferenceLine y={0} stroke="var(--border)" />
          <Bar dataKey="total" fill="var(--primary)" isAnimationActive={false} />
        </BarChart>
      ) : (
        <LineChart data={data} margin={{ top: 4, right: preview ? 4 : 12, bottom: 0, left: 0 }}>
          {axes}
          {tooltip}
          <ReferenceLine y={0} stroke="var(--border)" />
          <Line
            type="monotone"
            dataKey="total"
            stroke="var(--primary)"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      )}
    </ChartContainer>
  )
}
