import { useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { useCurrentUser } from "@/auth/use-auth"
import { todayLocal } from "@/budget/budget-utils"
import type { StatsChartContext } from "@/charts/catalog-stats"
import { ChartView } from "@/charts/chart-view"
import { ChartsPanel } from "@/charts/charts-panel"
import { SaveViewButton } from "@/charts/save-view-button"
import type { ChartCurve, ChartPresetItem, ChartSize, ChartSplit, XScale } from "@/charts/types"
import {
  activeViewOf,
  normalizeCharts,
  usePagePreset,
  useSaveView,
  useViewDraft,
} from "@/charts/use-page-preset"
import { ViewSwitcher } from "@/charts/view-switcher"
import { useResolvedPeriod } from "@/sprints/use-resolved-period"
import { CreateStatDialog } from "@/stats/create-stat-dialog"
import { StatFilterBar, StatPageActions } from "@/stats/stat-filter-bar"
import {
  DEFAULT_STAT_FILTERS,
  parseStatFilters,
  type ResolvedStatFilters,
  type StatFilters,
} from "@/stats/stat-filters"
import { useCategoryColor } from "@/stats/stat-colors"
import { StatsTable } from "@/stats/stats-table"
import { useStatCategories, useStats, useStatsSummary } from "@/stats/use-stats"

const NO_ITEMS: never[] = []

export function StatsMode() {
  const { t } = useTranslation()
  const today = todayLocal()
  const categories = useStatCategories()
  const colorOf = useCategoryColor()
  const user = useCurrentUser()
  const userId = user.data?.id
  const presetQuery = usePagePreset(userId, "stats")
  const activeView = activeViewOf(presetQuery.data)
  const savedCharts = normalizeCharts(activeView?.charts)
  const savedFilters = parseStatFilters(activeView?.filters) ?? DEFAULT_STAT_FILTERS
  const draft = useViewDraft(activeView?.id, savedCharts, savedFilters)
  const saveView = useSaveView(userId, "stats", activeView?.id, activeView?.name ?? undefined)
  const [saving, setSaving] = useState(false)
  const charts = draft.charts
  const storedFilters = draft.filters

  function persist(nextCharts: ChartPresetItem[], nextFilters: StatFilters) {
    draft.update({ charts: nextCharts, filters: nextFilters })
  }

  async function saveChanges() {
    if (saving) {
      return
    }

    setSaving(true)
    try {
      await saveView({ charts, filters: storedFilters })
      draft.reset()
    } catch {
      toast.error(t("charts.saveFailed"))
    } finally {
      setSaving(false)
    }
  }

  const filters = useMemo<StatFilters>(() => {
    const custom = storedFilters
    if (!categories.data) {
      return custom
    }

    const known = new Set(categories.data.map((category) => category.id))
    return {
      ...custom,
      categoryIds: custom.categoryIds.filter((id) => known.has(id)),
    }
  }, [storedFilters, categories.data])

  const resolvedPeriod = useResolvedPeriod(filters.period, "week")
  const noSprint = resolvedPeriod.status === "noSprint"
  const resolved = useMemo<ResolvedStatFilters>(
    () => ({
      period: resolvedPeriod.period,
      categoryIds: filters.categoryIds,
      uncategorized: filters.uncategorized,
    }),
    [filters, resolvedPeriod.period]
  )
  const filtersReady =
    Boolean(userId) && !presetQuery.isPending && resolvedPeriod.status !== "loading"
  const dataEnabled = filtersReady && resolvedPeriod.status === "ready"
  const chartsReady = dataEnabled && charts.length > 0

  const stats = useStats(resolved, dataEnabled)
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
    persist(next, storedFilters)
  }

  return (
    <>
      {noSprint ? <p className="text-sm text-muted-foreground">{t("charts.noSprint")}</p> : null}
      {resolvedPeriod.status === "error" ? (
        <p className="text-sm text-destructive">{t("common.error")}</p>
      ) : null}
      {userId && presetQuery.data ? (
        <ViewSwitcher
          userId={userId}
          page="stats"
          data={presetQuery.data}
          snapshot={{ charts, filters: storedFilters }}
          saveAction={
            <SaveViewButton dirty={draft.dirty} pending={saving} onSave={() => void saveChanges()} />
          }
          pageActions={
            <StatPageActions
              resolved={resolved}
              exportDisabled={noSprint}
              charts={charts}
              onAddCharts={updateCharts}
            />
          }
          createAction={<CreateStatDialog compact />}
        >
          <StatFilterBar
            filters={filters}
            resolvedPeriod={resolvedPeriod.period}
            today={today}
            noSprint={noSprint}
            onChange={(next) => persist(charts, next)}
          />
        </ViewSwitcher>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-end gap-2">
            <StatPageActions
              resolved={resolved}
              exportDisabled={noSprint}
              charts={charts}
              onAddCharts={updateCharts}
            />
            <CreateStatDialog compact />
          </div>
          <StatFilterBar
            filters={filters}
            resolvedPeriod={resolvedPeriod.period}
            today={today}
            noSprint={noSprint}
            onChange={(next) => persist(charts, next)}
          />
        </div>
      )}
      {noSprint ? null : (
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
      )}
      <StatsTable
        rows={noSprint ? NO_ITEMS : (stats.data ?? NO_ITEMS)}
        isPending={!filtersReady || (!noSprint && stats.isPending)}
        isError={stats.isError || resolvedPeriod.status === "error"}
        hasMore={!noSprint && stats.hasNextPage}
        isFetchingMore={stats.isFetchingNextPage}
        onLoadMore={() => void stats.fetchNextPage()}
      />
    </>
  )
}
