import type { ReactNode } from "react"
import { EllipsisVerticalIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { todayLocal } from "@/budget/budget-utils"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { PlannedBudgetInput } from "@/sprints/planned-budget-input"
import { SERIES_COLOR, SprintChart, type SprintChartRow } from "@/sprints/sprint-chart"
import {
  SPRINT_CHARTS,
  useSprintChartSettings,
  type SprintChartId,
  type SprintChartSettings,
} from "@/sprints/sprint-chart-settings"
import { addDays, diffDays } from "@/sprints/sprint-utils"
import {
  useSprintMetrics,
  type Sprint,
  type SprintComparison,
  type SprintDayMetrics,
  type SprintMetrics,
} from "@/sprints/use-sprints"

const GRID_CLASS = "grid gap-3 @2xl:grid-cols-2 @6xl:grid-cols-4"

const VALUE_OF: Record<SprintChartId, (day: SprintDayMetrics) => number | null> = {
  burndown: (day) => day.remainingTasks ?? null,
  expense: (day) => day.expense ?? null,
  remainingBudget: (day) => day.remainingBudget ?? null,
  points: (day) => day.points ?? null,
}

/** Charts whose headline is the sum of the days; the other ones already are running values. */
const SUMMED: ReadonlySet<SprintChartId> = new Set(["expense", "points"])

/** Value of a sprint as of the given day; a shorter sprint keeps its last value. */
function valueAt(metrics: SprintMetrics | null | undefined, id: SprintChartId, dayIndex: number) {
  const days = metrics?.days ?? []
  const last = Math.min(dayIndex, days.length - 1)
  if (last < 0) {
    return null
  }

  if (!SUMMED.has(id)) {
    return VALUE_OF[id](days[last])
  }

  const values = days.slice(0, last + 1).map(VALUE_OF[id])
  return values.some((value) => value !== null)
    ? values.reduce<number>((total, value) => total + (value ?? 0), 0)
    : null
}

function buildRows(
  sprint: Sprint,
  comparison: SprintComparison,
  id: SprintChartId,
  todayIndex: number
): SprintChartRow[] {
  const days = comparison.current?.days ?? []
  const totalTasks = comparison.current?.totalTasks ?? 0
  const valueOf = (day: SprintDayMetrics | undefined) => (day ? VALUE_OF[id](day) : null)

  return days.map((day, index) => ({
    date: addDays(sprint.startDate!, index),
    current: index <= todayIndex ? valueOf(day) : null,
    previous: valueOf(comparison.previous?.days?.[index]),
    average: valueOf(comparison.average?.days?.[index]),
    ...(id === "burndown" && totalTasks > 0
      ? { ideal: totalTasks * (1 - (index + 1) / days.length) }
      : null),
  }))
}

function ChartMenu({
  title,
  settings,
  onChange,
}: {
  title: string
  settings: SprintChartSettings
  onChange: (patch: Partial<SprintChartSettings>) => void
}) {
  const { t } = useTranslation()
  const keepOpen = (event: Event) => event.preventDefault()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-xs"
          className="text-muted-foreground"
          aria-label={t("charts.actions", { title })}
        >
          <EllipsisVerticalIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuRadioGroup
          value={settings.type}
          onValueChange={(type) => onChange({ type: type as SprintChartSettings["type"] })}
        >
          <DropdownMenuRadioItem value="line" onSelect={keepOpen}>
            {t("charts.type.line")}
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="bar" onSelect={keepOpen}>
            {t("charts.type.bar")}
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuCheckboxItem
            checked={settings.showValues}
            onSelect={keepOpen}
            onCheckedChange={(showValues) => onChange({ showValues })}
          >
            {t("charts.showValues")}
          </DropdownMenuCheckboxItem>
          <DropdownMenuCheckboxItem
            checked={settings.comparePrevious}
            onSelect={keepOpen}
            onCheckedChange={(comparePrevious) => onChange({ comparePrevious })}
          >
            {t("sprints.charts.comparePrevious")}
          </DropdownMenuCheckboxItem>
          <DropdownMenuCheckboxItem
            checked={settings.compareAverage}
            onSelect={keepOpen}
            onCheckedChange={(compareAverage) => onChange({ compareAverage })}
          >
            {t("sprints.charts.compareAverage")}
          </DropdownMenuCheckboxItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ComparedValue({
  series,
  value,
}: {
  series: "previous" | "average"
  value: string | null
}) {
  const { t } = useTranslation()

  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span
        className="size-2 shrink-0 rounded-full"
        style={{ backgroundColor: SERIES_COLOR[series] }}
      />
      {t(`sprints.charts.short.${series}`)}
      <span className="font-medium text-foreground tabular-nums">{value ?? "—"}</span>
    </span>
  )
}

function BudgetHeadline({
  sprint,
  remaining,
  daysLeft,
  format,
}: {
  sprint: Sprint
  remaining: number
  daysLeft: number
  format: (value: number) => string
}) {
  const { t } = useTranslation()
  const over = remaining < 0

  if ((sprint.plannedBudget ?? 0) === 0) {
    return <PlannedBudgetInput sprint={sprint} className="w-36" />
  }

  return (
    <>
      <span className={cn("text-xl font-semibold tabular-nums", over && "text-destructive")}>
        {format(Math.abs(remaining))}
      </span>
      <span className={cn("text-xs text-muted-foreground", over && "text-destructive")}>
        {over
          ? t("sprints.charts.overBudget")
          : daysLeft > 0
            ? t("sprints.charts.perDay", { value: format(remaining / daysLeft) })
            : t("sprints.charts.withinBudget")}
      </span>
    </>
  )
}

/** Four fixed charts of the sprint. The numbers compare the same day of the sprints. */
export function SprintCharts({ sprint }: { sprint: Sprint }) {
  const { i18n, t } = useTranslation()
  const { data, isPending, isError } = useSprintMetrics(sprint.id!)
  const { settings, change } = useSprintChartSettings()
  const number = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 })
  const money = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 0 })

  if (isPending) {
    return (
      <div className={GRID_CLASS}>
        {SPRINT_CHARTS.map((id) => (
          <Skeleton key={id} className="h-56 w-full rounded-xl" />
        ))}
      </div>
    )
  }

  if (isError) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{t("common.error")}</AlertDescription>
      </Alert>
    )
  }

  const lastIndex = (data.current?.days?.length ?? 1) - 1
  const todayIndex = Math.min(diffDays(sprint.startDate!, todayLocal()), lastIndex)
  const comparedIndex = todayIndex < 0 ? lastIndex : todayIndex
  const totalTasks = data.current?.totalTasks ?? 0
  const plannedBudget = sprint.plannedBudget ?? 0
  const currentValue = (id: SprintChartId) => valueAt(data.current, id, todayIndex)

  const headlines: Record<SprintChartId, ReactNode> = {
    burndown: (
      <>
        <span className="text-xl font-semibold tabular-nums">
          {number.format(currentValue("burndown") ?? totalTasks)}
        </span>
        <span className="text-xs text-muted-foreground">
          {t("sprints.charts.ofTasks", { count: totalTasks })}
        </span>
      </>
    ),
    expense: (
      <span className="text-xl font-semibold tabular-nums">
        {money.format(currentValue("expense") ?? 0)}
      </span>
    ),
    remainingBudget: (
      <BudgetHeadline
        sprint={sprint}
        remaining={currentValue("remainingBudget") ?? plannedBudget}
        daysLeft={lastIndex - todayIndex}
        format={money.format}
      />
    ),
    points: (
      <span className="text-xl font-semibold tabular-nums">
        {number.format(currentValue("points") ?? 0)}
      </span>
    ),
  }

  return (
    <div className={GRID_CLASS}>
      {SPRINT_CHARTS.map((id) => {
        const title = t(`sprints.charts.${id}`)
        const format = id === "burndown" || id === "points" ? number.format : money.format
        const chartSettings = settings[id]
        const compared = (metrics: SprintMetrics | null | undefined) => {
          const value = valueAt(metrics, id, comparedIndex)
          return value === null ? null : format(value)
        }

        return (
          <Card key={id} className="h-56 gap-0 overflow-visible py-0">
            <div className="flex h-8 shrink-0 items-center justify-between gap-2 pr-1 pl-3">
              <h3 className="truncate text-xs text-muted-foreground">{title}</h3>
              <ChartMenu
                title={title}
                settings={chartSettings}
                onChange={(patch) => change(id, patch)}
              />
            </div>
            <div className="flex h-7 shrink-0 items-baseline gap-2 px-3">{headlines[id]}</div>
            <div className="flex h-5 shrink-0 items-center gap-3 overflow-hidden px-3 text-xs text-muted-foreground">
              {chartSettings.comparePrevious ? (
                <ComparedValue series="previous" value={compared(data.previous)} />
              ) : null}
              {chartSettings.compareAverage ? (
                <ComparedValue series="average" value={compared(data.average)} />
              ) : null}
            </div>
            <div className="min-h-0 min-w-0 flex-1 pb-1">
              <SprintChart
                rows={buildRows(sprint, data, id, todayIndex)}
                settings={chartSettings}
                format={format}
              />
            </div>
          </Card>
        )
      })}
    </div>
  )
}
