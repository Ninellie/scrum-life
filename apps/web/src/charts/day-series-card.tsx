import {
  Bar,
  BarChart,
  CartesianGrid,
  DefaultZIndexes,
  LabelList,
  Line,
  LineChart,
  Rectangle,
  ReferenceLine,
  useActiveTooltipCoordinate,
  usePlotArea,
  useXAxisDomain,
  useXAxisScale,
  XAxis,
  YAxis,
  ZIndexLayer,
} from "recharts"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { cn } from "cn"

import { formatDateDotted } from "@/budget/budget-utils"
import { ChartLegendList, chartFocusClass } from "@/charts/chart-legend"
import type { ChartCurve, SeriesLine, SeriesPoint, XScale } from "@/charts/types"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { shiftDate } from "@/stats/stat-time"

const CHART_CONFIG: ChartConfig = {}
const POINT_LABEL_CLASS = "text-xs tabular-nums"
const POINT_LABEL_FILL = "color-mix(in oklch, var(--muted-foreground) 62%, white)"
const SERIES_CHART_MARGIN_TOP = 20
const SERIES_CHART_MARGIN_BOTTOM = 8

function formatDayMonth(date: string) {
  return formatDateDotted(date).slice(0, 5)
}

function formatTick(date: string, scale: XScale, language: string) {
  if (scale === "month") {
    const label = new Intl.DateTimeFormat(language, {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(`${date}T00:00:00Z`))
    return label.charAt(0).toLocaleUpperCase(language) + label.slice(1)
  }

  if (scale === "week") {
    return `${formatDayMonth(date)} - ${formatDayMonth(shiftDate(date, 6))}`
  }

  return formatDayMonth(date)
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

function categoryBandSize(
  domain: ReturnType<typeof useXAxisDomain>,
  scale: ReturnType<typeof useXAxisScale>,
) {
  if (!scale || !domain || domain.length < 2) {
    return 0
  }

  let previous: number | undefined
  let band = Number.POSITIVE_INFINITY
  for (const value of domain) {
    const coordinate = scale(value)
    if (coordinate == null) {
      continue
    }
    if (previous != null) {
      band = Math.min(band, Math.abs(coordinate - previous))
    }
    previous = coordinate
  }

  return Number.isFinite(band) ? band : 0
}

function LineChartBandCursor({ className }: { className?: string }) {
  const coordinate = useActiveTooltipCoordinate()
  const plotArea = usePlotArea()
  const domain = useXAxisDomain()
  const scale = useXAxisScale()

  if (!coordinate || !plotArea) {
    return null
  }

  const band = categoryBandSize(domain, scale) || plotArea.width

  return (
    <ZIndexLayer zIndex={DefaultZIndexes.cursorRectangle}>
      <Rectangle
        className={className}
        x={coordinate.x - band / 2}
        y={plotArea.y + 0.5}
        width={band}
        height={plotArea.height - 1}
        stroke="none"
        pointerEvents="none"
      />
    </ZIndexLayer>
  )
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
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const preview = size === "preview"
  const split = Boolean(lines && lines.length > 0)
  const showPointValues = showValues
  const data = seriesData(points, split ? lines : undefined)
  const focusedId =
    hoveredId != null && lines?.some((line) => line.id === hoveredId) ? hoveredId : null
  const highlightedId =
    activeId != null && lines?.some((line) => line.id === activeId) ? activeId : null

  function handleLegendHover(id: string | null) {
    setHoveredId(id)
    if (id != null) {
      setActiveId(id)
    }
  }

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

  const lineAxisScale = chartType === "line" ? "band" : undefined
  const axes = preview ? (
    chartType === "line" ? <XAxis dataKey="date" hide scale="band" /> : null
  ) : (
    <>
      <CartesianGrid vertical={false} />
      <XAxis
        dataKey="date"
        tickLine={false}
        axisLine={false}
        minTickGap={scale === "day" ? 36 : 72}
        tickMargin={6}
        scale={lineAxisScale}
        tickFormatter={(date: string) => formatTick(date, scale, i18n.language)}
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
      cursor={chartType === "line" ? <LineChartBandCursor /> : undefined}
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
        <BarChart
          data={data}
          margin={{
            top: SERIES_CHART_MARGIN_TOP,
            right: preview ? 4 : 12,
            bottom: SERIES_CHART_MARGIN_BOTTOM,
            left: 0,
          }}
        >
          {axes}
          {tooltip}
          <ReferenceLine y={0} stroke="var(--border)" />
          <Bar dataKey="total" fill="var(--primary)" isAnimationActive={false}>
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
          </Bar>
        </BarChart>
      ) : (
        <LineChart
          data={data}
          margin={{
            top: SERIES_CHART_MARGIN_TOP,
            right: preview ? 4 : 12,
            bottom: SERIES_CHART_MARGIN_BOTTOM,
            left: 0,
          }}
        >
          {axes}
          {tooltip}
          <ReferenceLine y={0} stroke="var(--border)" />
          {split ? (
            lines!.map((line) => {
              const focusClass = chartFocusClass(highlightedId, line.id)

              return (
                <Line
                  key={line.id}
                  type={curve}
                  dataKey={line.id}
                  name={line.name}
                  stroke={line.color}
                  strokeWidth={2}
                  className={focusClass}
                  dot={false}
                  activeDot={{ r: 3, strokeWidth: 0, fill: line.color, className: focusClass }}
                  isAnimationActive={false}
                >
                  {showPointValues ? (
                    <LabelList
                      dataKey={line.id}
                      position="top"
                      offset={11}
                      formatter={(value) => format(Number(value))}
                      fill={POINT_LABEL_FILL}
                      className={cn(POINT_LABEL_CLASS, focusClass)}
                    />
                  ) : null}
                </Line>
              )
            })
          ) : (
            <Line
              type={curve}
              dataKey="total"
              stroke="var(--primary)"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 3, strokeWidth: 0, fill: "var(--primary)" }}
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
      <div className={cn("chart-focus-root min-h-0 min-w-0 flex-1", focusedId && "chart-focus-on")}>{chart}</div>
      <ChartLegendList items={lines!} onHoverChange={handleLegendHover} />
    </div>
  )
}
