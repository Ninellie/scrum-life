import { CartesianGrid, Line, LineChart, ReferenceLine, XAxis, YAxis } from "recharts"
import { useTranslation } from "react-i18next"

import { formatAmount, formatDateDotted } from "@/budget/budget-utils"
import type { DayPoint } from "@/budget/filters"
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"

const CHART_CONFIG: ChartConfig = {}

function formatTick(date: string) {
  return formatDateDotted(date).slice(0, 5)
}

type DayLineCardProps = {
  title: string
  points: DayPoint[]
  /** Formats a value for the tooltip; defaults to a money amount. */
  format?: (value: number) => string
}

export function DayLineCard({ title, points, format }: DayLineCardProps) {
  const { i18n, t } = useTranslation()
  const formatValue = format ?? ((value: number) => formatAmount(value, i18n.language))

  return (
    <Card className="h-44 shrink-0 gap-2 py-3">
      <CardHeader className="px-4">
        <CardDescription className="font-medium">{title}</CardDescription>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 px-2">
        {points.length === 0 ? (
          <p className="px-2 text-sm text-muted-foreground">{t("budget.noData")}</p>
        ) : (
          <ChartContainer config={CHART_CONFIG} className="aspect-auto size-full">
            <LineChart data={points} margin={{ top: 4, right: 12, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="date"
                tickLine={false}
                axisLine={false}
                minTickGap={36}
                tickMargin={6}
                tickFormatter={formatTick}
              />
              <YAxis
                width={52}
                tickLine={false}
                axisLine={false}
                tickFormatter={(value: number) =>
                  new Intl.NumberFormat(i18n.language, {
                    notation: "compact",
                  }).format(value)
                }
              />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    hideIndicator
                    labelFormatter={(_, payload) =>
                      formatDateDotted((payload[0]?.payload as DayPoint).date)
                    }
                    formatter={(value) => (
                      <span className="font-mono font-medium tabular-nums">
                        {formatValue(Number(value))}
                      </span>
                    )}
                  />
                }
              />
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
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  )
}
