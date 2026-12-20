import { useTranslation } from "react-i18next"
import { Cell, Label, Pie, PieChart } from "recharts"

import { Card, CardContent } from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { NEUTRAL_COLOR } from "@/lib/category-colors"
import { useStatFormat } from "@/stats/stat-format"
import type { StatsSummary } from "@/stats/use-stats"

const CHART_CONFIG: ChartConfig = {}
const EMPTY_SLICES = [{ id: "empty", minutes: 1 }]
const MAX_SEGMENTS = 11
const MAX_LABELS = 7
const MIN_LABEL_SHARE = 0.03

type Slice = {
  id: string
  name: string
  minutes: number
  points: number
  color: string
}

type LabelProps = {
  id: string
  x: number
  y: number
  textAnchor: "start" | "middle" | "end"
  percent: number
  value: number
}

type LabelLineProps = {
  id: string
  points: { x: number; y: number }[]
}

type HoursDonutCardProps = {
  categories: NonNullable<StatsSummary["categories"]>
  totalMinutes: number
  names: Map<string, string>
  colorOf: (id: string | null) => string
}

export function HoursDonutCard({ categories, totalMinutes, names, colorOf }: HoursDonutCardProps) {
  const { i18n, t } = useTranslation()
  const format = useStatFormat()
  const percentFormat = new Intl.NumberFormat(i18n.language, {
    style: "percent",
    maximumFractionDigits: 1,
  })

  const ranked: Slice[] = categories
    .map((entry) => ({
      id: entry.categoryId ?? "none",
      name: entry.categoryId ? (names.get(entry.categoryId) ?? "…") : t("stats.category.none"),
      minutes: entry.minutes ?? 0,
      points: entry.points ?? 0,
      color: colorOf(entry.categoryId ?? null),
    }))
    .toSorted((a, b) => b.minutes - a.minutes)

  const head = ranked.slice(0, MAX_SEGMENTS)
  const tail = ranked.slice(MAX_SEGMENTS)
  const slices: Slice[] =
    tail.length > 0
      ? [
          ...head,
          {
            id: "other",
            name: t("budget.chart.other"),
            minutes: tail.reduce((sum, slice) => sum + slice.minutes, 0),
            points: tail.reduce((sum, slice) => sum + slice.points, 0),
            color: NEUTRAL_COLOR,
          },
        ]
      : head
  const isEmpty = slices.length === 0

  const sliceTotal = slices.reduce((sum, slice) => sum + slice.minutes, 0)
  const labelledIds = new Set(
    head
      .filter((slice) => slice.minutes / sliceTotal >= MIN_LABEL_SHARE)
      .slice(0, MAX_LABELS)
      .map((slice) => slice.id)
  )

  function renderLabelLine({ id, points }: LabelLineProps) {
    if (!labelledIds.has(id)) {
      return <g />
    }

    return (
      <polyline
        points={points.map((point) => `${point.x},${point.y}`).join(" ")}
        fill="none"
        stroke="var(--border)"
      />
    )
  }

  function renderLabel({ id, x, y, textAnchor, percent, value }: LabelProps) {
    if (!labelledIds.has(id)) {
      return <g />
    }

    return (
      <text
        x={x}
        y={y}
        textAnchor={textAnchor}
        dominantBaseline="central"
        className="fill-muted-foreground text-[10px] tabular-nums"
      >
        {format.duration(value)} ({percentFormat.format(percent)})
      </text>
    )
  }

  return (
    <Card className="h-[30rem] shrink-0 py-4 md:h-88">
      <CardContent className="flex min-h-0 flex-1 flex-col gap-3 px-4">
        <div className="min-h-0 flex-1">
          <ChartContainer config={CHART_CONFIG} className="aspect-auto size-full">
            <PieChart>
              {isEmpty ? null : (
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      hideLabel
                      formatter={(_value, _name, item) => {
                        const slice = item.payload as Slice
                        return (
                          <div className="flex w-full flex-col gap-0.5">
                            <div className="flex items-center gap-2">
                              <span
                                className="size-2 shrink-0 rounded-full"
                                style={{ backgroundColor: slice.color }}
                              />
                              <span>{slice.name}</span>
                            </div>
                            <div className="flex justify-between gap-4 text-muted-foreground">
                              <span className="font-mono tabular-nums">
                                {format.duration(slice.minutes)}
                              </span>
                              <span className="font-mono tabular-nums">
                                {format.points(slice.points)} {t("stats.pointsShort")}
                              </span>
                            </div>
                          </div>
                        )
                      }}
                    />
                  }
                />
              )}
              <Pie
                data={isEmpty ? EMPTY_SLICES : slices}
                dataKey="minutes"
                nameKey="name"
                startAngle={90}
                endAngle={-270}
                innerRadius="66%"
                outerRadius="76%"
                strokeWidth={2}
                stroke="var(--card)"
                isAnimationActive={false}
                label={isEmpty ? false : (props) => renderLabel(props as unknown as LabelProps)}
                labelLine={
                  isEmpty ? false : (props) => renderLabelLine(props as unknown as LabelLineProps)
                }
              >
                {isEmpty ? (
                  <Cell fill="var(--muted)" />
                ) : (
                  slices.map((slice) => <Cell key={slice.id} fill={slice.color} />)
                )}
                <Label
                  content={({ viewBox }) => {
                    if (!viewBox || !("cx" in viewBox) || !("cy" in viewBox)) {
                      return null
                    }

                    const cx = viewBox.cx ?? 0
                    const cy = viewBox.cy ?? 0

                    return (
                      <text textAnchor="middle">
                        <tspan
                          x={cx}
                          y={cy - 4}
                          textAnchor="middle"
                          dominantBaseline="central"
                          className="fill-foreground text-2xl font-semibold tabular-nums md:text-3xl"
                        >
                          {format.duration(totalMinutes)}
                        </tspan>
                        <tspan
                          x={cx}
                          y={cy + 24}
                          textAnchor="middle"
                          dominantBaseline="central"
                          className="fill-muted-foreground text-xs"
                        >
                          {t("stats.chart.totalDuration")}
                        </tspan>
                      </text>
                    )
                  }}
                />
              </Pie>
            </PieChart>
          </ChartContainer>
        </div>
        <ul className="grid max-h-20 shrink-0 grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-x-4 gap-y-1 overflow-y-auto text-sm md:max-h-[4.5rem]">
          {slices.map((slice) => (
            <li key={slice.id} className="flex h-6 min-w-0 items-center gap-2">
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: slice.color }}
              />
              <span className="truncate text-muted-foreground">{slice.name}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
