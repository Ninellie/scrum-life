import { useMemo, useState } from "react"
import { useTranslation } from "react-i18next"

import { useCurrentUser } from "@/auth/use-auth"
import { todayLocal } from "@/budget/budget-utils"
import { AddChartDialog } from "@/charts/add-chart-dialog"
import { catalogSize } from "@/charts/catalog"
import type { StatsChartContext } from "@/charts/catalog-stats"
import { ChartView } from "@/charts/chart-view"
import { ChartsPanel } from "@/charts/charts-panel"
import type { ChartCurve, ChartPresetItem, ChartSize, ChartSplit, XScale } from "@/charts/types"
import {
  normalizeCharts,
  useFlushPagePreset,
  usePagePreset,
  useSavePagePreset,
} from "@/charts/use-page-preset"
import { useSprint } from "@/sprints/use-sprints"
import { StatFilterBar } from "@/stats/stat-filter-bar"
import {
  DEFAULT_STAT_FILTERS,
  parseStatFilters,
  type ResolvedStatFilters,
  type StatFilters,
} from "@/stats/stat-filters"
import { useCategoryColor } from "@/stats/stat-colors"
import { shiftDate, weekStartOf } from "@/stats/stat-time"
import { StatsTable } from "@/stats/stats-table"
import { useStatCategories, useStats, useStatsSummary } from "@/stats/use-stats"

const NO_ITEMS: never[] = []

export function StatsMode() {
  const { t } = useTranslation()
  const today = todayLocal()
  const sprint = useSprint("current", today)
  const categories = useStatCategories()
  const colorOf = useCategoryColor()
  const user = useCurrentUser()
  const userId = user.data?.id
  const presetQuery = usePagePreset(userId, "stats")
  const savePreset = useSavePagePreset(userId, "stats")
  useFlushPagePreset(userId, "stats")
  const [addOpen, setAddOpen] = useState(false)

  const charts = normalizeCharts(presetQuery.data?.charts)
  const storedFilters = parseStatFilters(presetQuery.data?.filters)

  function persist(nextCharts: ChartPresetItem[], nextFilters: StatFilters) {
    savePreset({ charts: nextCharts, filters: nextFilters })
  }

  const filters = useMemo<StatFilters>(() => {
    const custom = storedFilters ?? DEFAULT_STAT_FILTERS
    if (!categories.data) {
      return custom
    }

    const known = new Set(categories.data.map((category) => category.id))
    return {
      ...custom,
      categoryIds: custom.categoryIds.filter((id) => known.has(id)),
    }
  }, [storedFilters, categories.data])

  const sprintData = sprint.data
  const resolved = useMemo<ResolvedStatFilters>(() => {
    let period: ResolvedStatFilters["period"]
    if (filters.period.kind === "dates") {
      period = { from: filters.period.from, to: filters.period.to }
    } else if (sprintData) {
      period = { from: sprintData.startDate!, to: sprintData.endDate! }
    } else {
      const weekStart = weekStartOf(today)
      period = { from: weekStart, to: shiftDate(weekStart, 6) }
    }

    return {
      period,
      categoryIds: filters.categoryIds,
      uncategorized: filters.uncategorized,
    }
  }, [filters, sprintData, today])
  const filtersReady =
    Boolean(userId) &&
    !presetQuery.isPending &&
    (filters.period.kind === "dates" || !sprint.isPending)
  const chartsReady = filtersReady && charts.length > 0

  const stats = useStats(resolved, filtersReady)
  const summary = useStatsSummary(resolved, chartsReady)

  const names = useMemo(
    () => new Map((categories.data ?? []).map((category) => [category.id!, category.name!])),
    [categories.data]
  )
  const context = useMemo<StatsChartContext>(
    () => ({
      summary: summary.data,
      period: resolved.period,
      categories: categories.data ?? [],
      names,
      colorOf,
      uncategorizedLabel: t("stats.category.none"),
    }),
    [summary.data, resolved.period, categories.data, names, colorOf, t]
  )

  function updateCharts(next: ChartPresetItem[]) {
    persist(next, storedFilters ?? filters)
  }

  return (
    <>
      <ChartsPanel
        page="stats"
        charts={charts}
        renderChart={(chart, size) => (
          <ChartView page="stats" chart={chart} size={size} context={context} />
        )}
        onReorder={updateCharts}
        onChangeSize={(id, size: ChartSize) =>
          updateCharts(charts.map((chart) => (chart.id === id ? { ...chart, size } : chart)))
        }
        onRemove={(id) => updateCharts(charts.filter((chart) => chart.id !== id))}
        onChangeScale={(id, scale: XScale) =>
          updateCharts(charts.map((chart) => (chart.id === id ? { ...chart, xScale: scale } : chart)))
        }
        onChangeCurve={(id, curve: ChartCurve) =>
          updateCharts(charts.map((chart) => (chart.id === id ? { ...chart, curve } : chart)))
        }
        onChangeShowValues={(id, showValues: boolean) =>
          updateCharts(charts.map((chart) => (chart.id === id ? { ...chart, showValues } : chart)))
        }
        onChangeSplit={(id, split: ChartSplit) =>
          updateCharts(charts.map((chart) => (chart.id === id ? { ...chart, split } : chart)))
        }
      />
      <StatFilterBar
        filters={filters}
        resolved={resolved}
        today={today}
        onChange={(next) => persist(charts, next)}
        onAddChart={() => setAddOpen(true)}
        addChartDisabled={charts.length >= catalogSize("stats")}
      />
      <StatsTable
        rows={stats.data ?? NO_ITEMS}
        isPending={!filtersReady || stats.isPending}
        isError={stats.isError}
        hasMore={stats.hasNextPage}
        isFetchingMore={stats.isFetchingNextPage}
        onLoadMore={() => void stats.fetchNextPage()}
      />
      <AddChartDialog
        page="stats"
        charts={charts}
        open={addOpen}
        onOpenChange={setAddOpen}
        onAdd={updateCharts}
      />
    </>
  )
}
