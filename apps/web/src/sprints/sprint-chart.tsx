import {
  Bar,
  CartesianGrid,
  ComposedChart,
  LabelList,
  Line,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts"
import { useTranslation } from "react-i18next"

import { formatDateDotted } from "@/budget/budget-utils"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import type { SprintChartSettings } from "@/sprints/sprint-chart-settings"

export type SprintChartRow = {
  date: string
  current: number | null
  previous: number | null
  average: number | null
  /** Even pace towards zero; only the burndown has it. */
  ideal?: number
}

export const SERIES_COLOR = {
  current: "var(--primary)",
  previous: "var(--chart-2)",
  average: "var(--chart-3)",
} as const

type SeriesName = keyof typeof SERIES_COLOR

const CHART_CONFIG: ChartConfig = {}
const LABEL_FILL = "color-mix(in oklch, var(--muted-foreground) 62%, var(--foreground))"

type SprintChartProps = {
  rows: SprintChartRow[]
  settings: SprintChartSettings
  format: (value: number) => string
}

export function SprintChart({ rows, settings, format }: SprintChartProps) {
  const { i18n, t } = useTranslation()
  const compact = new Intl.NumberFormat(i18n.language, {
    notation: "compact",
    maximumFractionDigits: 1,
  })
  // A line through a single point is invisible, so the first day of a sprint is drawn as a dot.
  const singlePoint = rows.filter((row) => row.current !== null).length === 1
  const hasIdeal = settings.type === "line" && rows.some((row) => row.ideal !== undefined)

  const values = settings.showValues ? (
    <LabelList
      dataKey="current"
      position="top"
      offset={7}
      formatter={(value) => (value == null ? "" : compact.format(Number(value)))}
      fill={LABEL_FILL}
      className="text-[10px] tabular-nums"
    />
  ) : null

  return (
    <ChartContainer config={CHART_CONFIG} className="aspect-auto size-full">
      <ComposedChart data={rows} margin={{ top: 16, right: 10, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="date"
          tickLine={false}
          axisLine={false}
          minTickGap={18}
          tickMargin={4}
          tickFormatter={(date: string) => formatDateDotted(date).slice(0, 5)}
        />
        <YAxis
          width={38}
          tickLine={false}
          axisLine={false}
          tickCount={4}
          tickFormatter={(value: number) => compact.format(value)}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              hideIndicator
              labelFormatter={(_, payload) =>
                formatDateDotted((payload[0]?.payload as SprintChartRow).date)
              }
              formatter={(value, name) => {
                const series = name as SeriesName
                return (
                  <div className="flex w-full items-center justify-between gap-4">
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      <span
                        className="size-2 shrink-0 rounded-full"
                        style={{ backgroundColor: SERIES_COLOR[series] }}
                      />
                      {t(`sprints.charts.series.${series}`)}
                    </span>
                    <span className="font-medium tabular-nums">{format(Number(value))}</span>
                  </div>
                )
              }}
            />
          }
        />
        <ReferenceLine y={0} stroke="var(--border)" />
        {settings.type === "bar" ? (
          <Bar
            dataKey="current"
            name="current"
            fill={SERIES_COLOR.current}
            isAnimationActive={false}
          >
            {values}
          </Bar>
        ) : null}
        {hasIdeal ? (
          <Line
            type="linear"
            dataKey="ideal"
            stroke="var(--muted-foreground)"
            strokeOpacity={0.55}
            strokeWidth={1}
            strokeDasharray="3 4"
            dot={false}
            activeDot={false}
            tooltipType="none"
            isAnimationActive={false}
          />
        ) : null}
        {settings.compareAverage ? (
          <Line
            type="monotone"
            dataKey="average"
            name="average"
            stroke={SERIES_COLOR.average}
            strokeWidth={1.5}
            dot={false}
            activeDot={{ r: 2.5, strokeWidth: 0 }}
            isAnimationActive={false}
          />
        ) : null}
        {settings.comparePrevious ? (
          <Line
            type="monotone"
            dataKey="previous"
            name="previous"
            stroke={SERIES_COLOR.previous}
            strokeWidth={1.5}
            dot={false}
            activeDot={{ r: 2.5, strokeWidth: 0 }}
            isAnimationActive={false}
          />
        ) : null}
        {settings.type === "line" ? (
          <Line
            type="monotone"
            dataKey="current"
            name="current"
            stroke={SERIES_COLOR.current}
            strokeWidth={2.5}
            dot={singlePoint ? { r: 3, strokeWidth: 0, fill: SERIES_COLOR.current } : false}
            activeDot={{ r: 3, strokeWidth: 0 }}
            isAnimationActive={false}
          >
            {values}
          </Line>
        ) : null}
      </ComposedChart>
    </ChartContainer>
  )
}
