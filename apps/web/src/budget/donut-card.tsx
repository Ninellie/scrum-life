import { useTranslation } from "react-i18next"
import { Cell, Pie, PieChart } from "recharts"

import { formatAmount } from "@/budget/budget-utils"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

const CHART_CONFIG: ChartConfig = {}
const PALETTE_SIZE = 10
const LEGEND_ROWS = 4
const LEGEND_COLUMNS = 4
const VISIBLE_ITEMS = LEGEND_ROWS * LEGEND_COLUMNS

function sliceColor(index: number) {
  return `var(--chart-${(index % PALETTE_SIZE) + 1})`
}

export type DonutSlice = { id: string; name: string; total: number }

type LegendRowProps = {
  color: string
  name: string
  amount: string
}

function LegendRow({ color, name, amount }: LegendRowProps) {
  return (
    <li className="flex h-5 items-center gap-2 text-sm">
      <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
      <span className="min-w-0 flex-1 truncate">{name}</span>
      <span className="tabular-nums text-muted-foreground">{amount}</span>
    </li>
  )
}

type DonutCardProps = {
  title: string
  slices: DonutSlice[]
}

export function DonutCard({ title, slices }: DonutCardProps) {
  const { i18n, t } = useTranslation()
  const format = (value: number) => formatAmount(value, i18n.language)

  const data = slices
    .toSorted((a, b) => b.total - a.total)
    .map((slice, index) => ({ ...slice, fill: sliceColor(index) }))
  const total = data.reduce((sum, slice) => sum + slice.total, 0)
  const hasOverflow = data.length > VISIBLE_ITEMS
  const visible = hasOverflow ? data.slice(0, VISIBLE_ITEMS - 1) : data
  const hiddenCount = data.length - visible.length

  return (
    <Card className="h-44 gap-2 py-3">
      <CardHeader className="px-4">
        <CardDescription>{title}</CardDescription>
        <CardAction className="text-lg font-medium tabular-nums">{format(total)}</CardAction>
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 items-center gap-4 px-4">
        {data.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("budget.noData")}</p>
        ) : (
          <>
            <ChartContainer config={CHART_CONFIG} className="aspect-square size-28 shrink-0">
              <PieChart>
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
                <Pie
                  data={data}
                  dataKey="total"
                  nameKey="name"
                  innerRadius={34}
                  outerRadius={54}
                  strokeWidth={2}
                  stroke="var(--card)"
                >
                  {data.map((slice) => (
                    <Cell key={slice.id} fill={slice.fill} />
                  ))}
                </Pie>
              </PieChart>
            </ChartContainer>
            <ul className="grid min-w-0 flex-1 grid-flow-col grid-cols-4 grid-rows-4 gap-x-3">
              {visible.map((slice) => (
                <LegendRow
                  key={slice.id}
                  color={slice.fill}
                  name={slice.name}
                  amount={format(slice.total)}
                />
              ))}
              {hasOverflow ? (
                <li className="flex h-5 items-center">
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="ghost" size="xs" className="-ml-2.5 text-muted-foreground">
                        … {t("budget.more", { count: hiddenCount })}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent align="start" className="w-72 p-2">
                      <ul className="flex max-h-64 flex-col overflow-y-auto">
                        {data.slice(visible.length).map((slice) => (
                          <LegendRow
                            key={slice.id}
                            color={slice.fill}
                            name={slice.name}
                            amount={format(slice.total)}
                          />
                        ))}
                      </ul>
                    </PopoverContent>
                  </Popover>
                </li>
              ) : null}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  )
}
