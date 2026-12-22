import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, XAxis, YAxis } from "recharts"
import { useTranslation } from "react-i18next"

import { formatDateDotted } from "@/budget/budget-utils"
import type { SeriesLine, SeriesPoint, XScale } from "@/charts/types"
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
  lines?: SeriesLine[]
  scale: XScale
  size: "preview" | "full"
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
  format,
}: DaySeriesCardProps) {
  const { i18n, t } = useTranslation()
  const preview = size === "preview"
  const split = Boolean(lines && lines.length > 0)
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
        <LineChart data={data} margin={{ top: 4, right: preview ? 4 : 12, bottom: 0, left: 0 }}>
          {axes}
          {tooltip}
          <ReferenceLine y={0} stroke="var(--border)" />
          {split ? (
            lines!.map((line) => (
              <Line
                key={line.id}
                type="monotone"
                dataKey={line.id}
                name={line.name}
                stroke={line.color}
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            ))
          ) : (
            <Line
              type="monotone"
              dataKey="total"
              stroke="var(--primary)"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
          )}
        </LineChart>
      )}
    </ChartContainer>
  )

  if (!split || preview) {
    return chart
  }

  return (
    <div className="flex size-full min-h-0 min-w-0 flex-col">
      <div className="min-h-0 flex-1">{chart}</div>
      <ul className="grid max-h-16 shrink-0 grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-x-4 gap-y-1 overflow-y-auto px-4 pb-3 text-sm">
        {lines!.map((line) => (
          <li key={line.id} className="flex h-6 min-w-0 items-center gap-2">
            <span
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: line.color }}
            />
            <span className="truncate text-muted-foreground">{line.name}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
