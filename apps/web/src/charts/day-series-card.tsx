import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Line,
  LineChart,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts"
import { useTranslation } from "react-i18next"

import { formatDateDotted } from "@/budget/budget-utils"
import { ChartLegendList } from "@/charts/chart-legend"
import type { ChartCurve, SeriesLine, SeriesPoint, XScale } from "@/charts/types"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"

const CHART_CONFIG: ChartConfig = {}
const POINT_LABEL_CLASS = "text-xs tabular-nums"
const POINT_LABEL_FILL = "color-mix(in oklch, var(--muted-foreground) 62%, white)"

function formatTick(date: string, scale: XScale) {
  const dotted = formatDateDotted(date)
  return scale === "month" ? dotted.slice(3) : dotted.slice(0, 5)
}

type DaySeriesCardProps = {
  chartType: "line" | "bar"
  points: SeriesPoint[]
  lines?: SeriesLine[]
  scale: XScale
  size: "preview" | "full"
  curve?: ChartCurve
  showValues?: boolean
  format: (value: number) => string
}

function seriesData(points: SeriesPoint[], lines: SeriesLine[] | undefined) {
  if (!lines) {
    return points.map((point) => ({ date: point.date, total: point.value }))
  }

  return points.map((point, index) => {
    const row: Record<string, string | number> = { date: point.date }
    for (const line of lines) {
      row[line.id] = line.points[index]?.value ?? 0
    }
    return row
  })
}

export function DaySeriesCard({
  chartType,
  points,
  lines,
  scale,
  size,
  curve = "monotone",
  showValues = false,
  format,
}: DaySeriesCardProps) {
  const { i18n, t } = useTranslation()
  const preview = size === "preview"
  const split = Boolean(lines && lines.length > 0)
  const showPointValues = showValues && !preview
  const data = seriesData(points, split ? lines : undefined)
  const config: ChartConfig = split
    ? Object.fromEntries(lines!.map((line) => [line.id, { label: line.name, color: line.color }]))
    : CHART_CONFIG

  if (points.length === 0 || (lines && lines.length === 0)) {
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
          formatter={(value, name, item) => {
            const line = split
              ? lines!.find((entry) => entry.id === name || entry.name === name)
              : undefined
            return (
              <div className="flex w-full items-center justify-between gap-4">
                {line ? (
                  <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: line.color || item.color }}
                    />
                    <span className="truncate">{line.name}</span>
                  </span>
                ) : null}
                <span className="font-mono font-medium tabular-nums">{format(Number(value))}</span>
              </div>
            )
          }}
        />
      }
    />
  )

  const chart = (
    <ChartContainer config={config} className="aspect-auto size-full">
      {chartType === "bar" ? (
        <BarChart data={data} margin={{ top: 4, right: preview ? 4 : 12, bottom: 0, left: 0 }}>
          {axes}
          {tooltip}
          <ReferenceLine y={0} stroke="var(--border)" />
          <Bar dataKey="total" fill="var(--primary)" isAnimationActive={false} />
        </BarChart>
      ) : (
        <LineChart
          data={data}
          margin={{ top: showPointValues ? 24 : 4, right: preview ? 4 : 12, bottom: 0, left: 0 }}
        >
          {axes}
          {tooltip}
          <ReferenceLine y={0} stroke="var(--border)" />
          {split ? (
            lines!.map((line) => (
              <Line
                key={line.id}
                type={curve}
                dataKey={line.id}
                name={line.name}
                stroke={line.color}
                strokeWidth={2}
                dot={showPointValues ? { r: 3, strokeWidth: 0, fill: line.color } : false}
                isAnimationActive={false}
              >
                {showPointValues ? (
                  <LabelList
                    dataKey={line.id}
                    position="top"
                    offset={11}
                    formatter={(value) => format(Number(value))}
                    fill={POINT_LABEL_FILL}
                    className={POINT_LABEL_CLASS}
                  />
                ) : null}
              </Line>
            ))
          ) : (
            <Line
              type={curve}
              dataKey="total"
              stroke="var(--primary)"
              strokeWidth={2}
              dot={showPointValues ? { r: 3, strokeWidth: 0, fill: "var(--primary)" } : false}
              isAnimationActive={false}
            >
              {showPointValues ? (
                <LabelList
                  dataKey="total"
                  position="top"
                  offset={11}
                  formatter={(value) => format(Number(value))}
                  fill={POINT_LABEL_FILL}
                  className={POINT_LABEL_CLASS}
                />
              ) : null}
            </Line>
          )}
        </LineChart>
      )}
    </ChartContainer>
  )

  if (!split || preview) {
    return chart
  }

  return (
    <div className="flex size-full min-h-0 min-w-0 gap-3">
      <div className="min-h-0 min-w-0 flex-1">{chart}</div>
      <ChartLegendList items={lines!} />
    </div>
  )
}
