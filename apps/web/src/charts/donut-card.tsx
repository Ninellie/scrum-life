import { useId } from "react"
import { useTranslation } from "react-i18next"
import { Cell, Label, Pie, PieChart } from "recharts"

import type { SliceDatum } from "@/charts/types"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { NEUTRAL_COLOR } from "@/lib/category-colors"

const CHART_CONFIG: ChartConfig = {}
const EMPTY_SLICES = [{ id: "empty", weight: 1 }]
const MAX_SEGMENTS = 11
const MAX_LABELS = 7
const MIN_LABEL_SHARE = 0.03
const OTHER_COLOR = "var(--muted-foreground)"

const HATCH_STYLE = {
  backgroundImage:
    "repeating-linear-gradient(45deg, transparent 0 1.5px, color-mix(in oklab, var(--card) 55%, transparent) 1.5px 3px)",
}

type PreparedSlice = SliceDatum & { weight: number }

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

type DonutCardProps = {
  slices: SliceDatum[]
  size: "preview" | "full"
  centerValue: string
  centerLabel: string
  centerNegative?: boolean
  formatValue: (value: number) => string
  formatLabel?: (slice: SliceDatum, percent: number) => string
}

function groupSlices(slices: SliceDatum[], otherLabel: string): PreparedSlice[] {
  const ranked = slices
    .filter((slice) => slice.value !== 0)
    .map((slice) => ({ ...slice, weight: Math.abs(slice.value) }))
    .toSorted((a, b) => b.weight - a.weight)

  const head = ranked.slice(0, MAX_SEGMENTS)
  const tail = ranked.slice(MAX_SEGMENTS)
  const other: PreparedSlice[] = [false, true].flatMap((hatched) => {
    const group = tail.filter((slice) => Boolean(slice.hatched) === hatched)
    const value = group.reduce((sum, slice) => sum + slice.value, 0)
    const weight = group.reduce((sum, slice) => sum + slice.weight, 0)
    return weight > 0
      ? [
          {
            id: hatched ? "other-hatched" : "other",
            name: otherLabel,
            value,
            weight,
            color: OTHER_COLOR,
            hatched,
          },
        ]
      : []
  })

  return [...head, ...other]
}

export function DonutCard({
  slices,
  size,
  centerValue,
  centerLabel,
  centerNegative,
  formatValue,
  formatLabel,
}: DonutCardProps) {
  const { i18n, t } = useTranslation()
  const hatchPrefix = useId().replace(/:/g, "")
  const preview = size === "preview"
  const percentFormat = new Intl.NumberFormat(i18n.language, {
    style: "percent",
    maximumFractionDigits: 1,
  })

  const prepared = groupSlices(slices, t("budget.chart.other"))
  const isEmpty = prepared.length === 0
  const sliceTotal = prepared.reduce((sum, slice) => sum + slice.weight, 0)
  const labelledIds = new Set(
    preview
      ? []
      : prepared
          .slice(0, MAX_SEGMENTS)
          .filter((slice) => slice.weight / sliceTotal >= MIN_LABEL_SHARE)
          .slice(0, MAX_LABELS)
          .map((slice) => slice.id)
  )
  const hatched = prepared.filter((slice) => slice.hatched)

  function hatchId(id: string) {
    return `${hatchPrefix}-${id}`
  }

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

  function renderLabel({ id, x, y, textAnchor, percent }: LabelProps) {
    if (!labelledIds.has(id)) {
      return <g />
    }

    const slice = prepared.find((item) => item.id === id)
    if (!slice) {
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
        {formatLabel
          ? formatLabel(slice, percent)
          : `${formatValue(slice.value)} (${percentFormat.format(percent)})`}
      </text>
    )
  }

  return (
    <div className="flex size-full min-h-0 min-w-0 flex-col">
      <div className="min-h-0 flex-1">
        <ChartContainer config={CHART_CONFIG} className="aspect-auto size-full">
          <PieChart>
            <defs>
              {hatched.map((slice) => (
                <pattern
                  key={slice.id}
                  id={hatchId(slice.id)}
                  patternUnits="userSpaceOnUse"
                  width="6"
                  height="6"
                  patternTransform="rotate(45)"
                >
                  <rect width="6" height="6" fill={slice.color} />
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="6"
                    stroke="var(--card)"
                    strokeWidth="2.5"
                    strokeOpacity="0.55"
                  />
                </pattern>
              ))}
            </defs>
            {isEmpty ? null : (
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    hideLabel
                    formatter={(_value, _name, item) => {
                      const slice = item.payload as PreparedSlice
                      return (
                        <div className="flex w-full justify-between gap-4">
                          <span>{slice.name}</span>
                          <span className="font-mono tabular-nums">{formatValue(slice.value)}</span>
                        </div>
                      )
                    }}
                  />
                }
              />
            )}
            <Pie
              data={isEmpty ? EMPTY_SLICES : prepared}
              dataKey="weight"
              nameKey="name"
              startAngle={90}
              endAngle={-270}
              innerRadius="66%"
              outerRadius="76%"
              strokeWidth={2}
              stroke="var(--card)"
              isAnimationActive={false}
              label={preview || isEmpty ? false : (props) => renderLabel(props as unknown as LabelProps)}
              labelLine={
                preview || isEmpty
                  ? false
                  : (props) => renderLabelLine(props as unknown as LabelLineProps)
              }
            >
              {isEmpty ? (
                <Cell fill="var(--muted)" />
              ) : (
                prepared.map((slice) => (
                  <Cell
                    key={slice.id}
                    fill={slice.hatched ? `url(#${hatchId(slice.id)})` : slice.color}
                  />
                ))
              )}
              {preview ? null : (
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
                          className={
                            centerNegative
                              ? "fill-destructive text-2xl font-semibold tabular-nums md:text-3xl"
                              : "fill-foreground text-2xl font-semibold tabular-nums md:text-3xl"
                          }
                        >
                          {centerValue}
                        </tspan>
                        <tspan
                          x={cx}
                          y={cy + 24}
                          textAnchor="middle"
                          dominantBaseline="central"
                          className="fill-muted-foreground text-xs"
                        >
                          {centerLabel}
                        </tspan>
                      </text>
                    )
                  }}
                />
              )}
            </Pie>
          </PieChart>
        </ChartContainer>
      </div>
      {preview ? null : (
        <ul className="grid max-h-20 shrink-0 grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-x-4 gap-y-1 overflow-y-auto px-4 pb-3 text-sm md:max-h-[4.5rem]">
          {prepared.map((slice) => (
            <li key={slice.id} className="flex h-6 min-w-0 items-center gap-2">
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{
                  backgroundColor: slice.color || NEUTRAL_COLOR,
                  ...(slice.hatched ? HATCH_STYLE : null),
                }}
              />
              <span className="truncate text-muted-foreground">{slice.name}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
