import { useTranslation } from "react-i18next"
import { Cell, Label, Pie, PieChart } from "recharts"

import type { components } from "@/api/schema"
import { formatAmount } from "@/budget/budget-utils"
import { useCategoryColor } from "@/budget/category-color"
import { Card, CardContent } from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"

const CHART_CONFIG: ChartConfig = {}
const EMPTY_SLICES = [{ id: "empty", total: 1 }]
const MAX_SEGMENTS = 11
const MAX_LABELS = 7
const MIN_LABEL_SHARE = 0.03
const OTHER_COLOR = "var(--muted-foreground)"

const HATCH_STYLE = {
  backgroundImage:
    "repeating-linear-gradient(45deg, transparent 0 1.5px, color-mix(in oklab, var(--card) 55%, transparent) 1.5px 3px)",
}

type Slice = { id: string; name: string; total: number; color: string; isIncome: boolean }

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

type BalanceDonutCardProps = {
  categories: components["schemas"]["CategoryTotalDto"][]
  balance: number
  names: Map<string, string>
}

function hatchId(id: string) {
  return `hatch-${id}`
}

export function BalanceDonutCard({ categories, balance, names }: BalanceDonutCardProps) {
  const { i18n, t } = useTranslation()
  const categoryColor = useCategoryColor()
  const format = (value: number) => formatAmount(value, i18n.language)
  const compact = new Intl.NumberFormat(i18n.language, {
    notation: "compact",
    maximumFractionDigits: 2,
  })
  const percentFormat = new Intl.NumberFormat(i18n.language, {
    style: "percent",
    maximumFractionDigits: 1,
  })

  const ranked: Slice[] = categories
    .map((entry) => ({
      id: entry.categoryId!,
      name: names.get(entry.categoryId!) ?? "…",
      total: entry.total ?? 0,
      color: categoryColor(entry.categoryId!),
      isIncome: entry.type === "income",
    }))
    .toSorted((a, b) => b.total - a.total)

  const head = ranked.slice(0, MAX_SEGMENTS)
  const tail = ranked.slice(MAX_SEGMENTS)
  const otherSlices: Slice[] = [false, true].flatMap((isIncome) => {
    const total = tail
      .filter((slice) => slice.isIncome === isIncome)
      .reduce((sum, slice) => sum + slice.total, 0)

    return total > 0
      ? [
          {
            id: isIncome ? "other-income" : "other-expense",
            name: t("budget.chart.other"),
            total,
            color: OTHER_COLOR,
            isIncome,
          },
        ]
      : []
  })
  const slices = [...head, ...otherSlices]
  const incomeSlices = slices.filter((slice) => slice.isIncome)
  const isEmpty = slices.length === 0

  const sliceTotal = slices.reduce((sum, slice) => sum + slice.total, 0)
  const labelledIds = new Set(
    head
      .filter((slice) => slice.total / sliceTotal >= MIN_LABEL_SHARE)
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
        {compact.format(value)} ({percentFormat.format(percent)})
      </text>
    )
  }

  return (
    <Card className="h-[30rem] shrink-0 py-4 md:h-88">
      <CardContent className="flex min-h-0 flex-1 flex-col gap-3 px-4">
        <div className="min-h-0 flex-1">
          <ChartContainer config={CHART_CONFIG} className="aspect-auto size-full">
            <PieChart>
              <defs>
                {incomeSlices.map((slice) => (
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
                      formatter={(value, _name, item) => (
                        <div className="flex w-full justify-between gap-4">
                          <span>{(item.payload as { name: string }).name}</span>
                          <span className="font-mono tabular-nums">{format(Number(value))}</span>
                        </div>
                      )}
                    />
                  }
                />
              )}
              <Pie
                data={isEmpty ? EMPTY_SLICES : slices}
                dataKey="total"
                nameKey="name"
                startAngle={90}
                endAngle={-270}
                innerRadius="66%"
                outerRadius="76%"
                strokeWidth={2}
                stroke="var(--card)"
                isAnimationActive={false}
                label={isEmpty ? false : (props) => renderLabel(props as unknown as LabelProps)}
                labelLine={isEmpty ? false : (props) => renderLabelLine(props as unknown as LabelLineProps)}
              >
                {isEmpty ? (
                  <Cell fill="var(--muted)" />
                ) : (
                  slices.map((slice) => (
                    <Cell
                      key={slice.id}
                      fill={slice.isIncome ? `url(#${hatchId(slice.id)})` : slice.color}
                    />
                  ))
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
                          className={
                            balance < 0
                              ? "fill-destructive text-2xl font-semibold tabular-nums md:text-3xl"
                              : "fill-foreground text-2xl font-semibold tabular-nums md:text-3xl"
                          }
                        >
                          {format(balance)}
                        </tspan>
                        <tspan
                          x={cx}
                          y={cy + 24}
                          textAnchor="middle"
                          dominantBaseline="central"
                          className="fill-muted-foreground text-xs"
                        >
                          {t("budget.chart.balance")}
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
                style={{
                  backgroundColor: slice.color,
                  ...(slice.isIncome ? HATCH_STYLE : null),
                }}
              />
              <span className="truncate text-muted-foreground">{slice.name}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
