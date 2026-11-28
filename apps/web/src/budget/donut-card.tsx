import { useTranslation } from "react-i18next"
import { Cell, Pie, PieChart } from "recharts"

import { formatAmount } from "@/budget/budget-utils"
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

const CHART_CONFIG: ChartConfig = {}
const PALETTE_SIZE = 10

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
            <ul className="flex max-h-28 min-w-0 flex-1 flex-col gap-0.5 overflow-y-auto pr-1">
              {data.map((slice) => (
                <LegendRow
                  key={slice.id}
                  color={slice.fill}
                  name={slice.name}
                  amount={format(slice.total)}
                />
              ))}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  )
}
