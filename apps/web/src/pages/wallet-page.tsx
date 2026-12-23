import { useMemo, useState } from "react"
import { useTranslation } from "react-i18next"

import { useCurrentUser } from "@/auth/use-auth"
import { useCategoryColor } from "@/budget/category-color"
import { FilterBar } from "@/budget/filter-bar"
import { parseWalletFilters, type TransactionFilters } from "@/budget/filters"
import { TransactionsTable } from "@/budget/transactions-table"
import { useBudgetSummary, useCategories, usePlaces, useTransactions } from "@/budget/use-budget"
import { AddChartDialog } from "@/charts/add-chart-dialog"
import { catalogSize } from "@/charts/catalog"
import type { WalletChartContext } from "@/charts/catalog-wallet"
import { ChartView } from "@/charts/chart-view"
import { ChartsPanel } from "@/charts/charts-panel"
import type { ChartCurve, ChartPresetItem, ChartSize, XScale } from "@/charts/types"
import {
  normalizeCharts,
  useFlushPagePreset,
  usePagePreset,
  useSavePagePreset,
} from "@/charts/use-page-preset"
import { useSprint } from "@/sprints/use-sprints"

const NO_ITEMS: never[] = []

export function WalletPage() {
  const { t } = useTranslation()
  const current = useSprint("current")
  const categories = useCategories()
  const places = usePlaces()
  const categoryColor = useCategoryColor()
  const user = useCurrentUser()
  const userId = user.data?.id
  const presetQuery = usePagePreset(userId, "wallet")
  const savePreset = useSavePagePreset(userId, "wallet")
  useFlushPagePreset(userId, "wallet")
  const [addOpen, setAddOpen] = useState(false)

  const charts = normalizeCharts(presetQuery.data?.charts)
  const storedFilters = parseWalletFilters(presetQuery.data?.filters)

  const defaults = useMemo<TransactionFilters>(
    () => ({
      period: current.data ? { from: current.data.startDate!, to: current.data.endDate! } : {},
      categoryIds: [],
      placeIds: [],
      kind: "all",
    }),
    [current.data]
  )
  const filters = useMemo(() => {
    const custom = storedFilters
    if (!custom) {
      return defaults
    }

    const categoryIds = new Set(categories.data?.map((category) => category.id))
    const placeIds = new Set(places.data?.map((place) => place.id))
    return {
      ...custom,
      categoryIds: categories.data
        ? custom.categoryIds.filter((id) => categoryIds.has(id))
        : custom.categoryIds,
      placeIds: places.data ? custom.placeIds.filter((id) => placeIds.has(id)) : custom.placeIds,
    }
  }, [storedFilters, defaults, categories.data, places.data])
  const filtersReady =
    Boolean(userId) && !presetQuery.isPending && (storedFilters !== null || !current.isPending)
  const chartsReady = filtersReady && charts.length > 0

  const transactions = useTransactions(filters, filtersReady)
  const summary = useBudgetSummary(filters, chartsReady)

  const categoryNames = useMemo(
    () => new Map((categories.data ?? []).map((category) => [category.id!, category.name!])),
    [categories.data]
  )
  const placeNames = useMemo(
    () => new Map((places.data ?? []).map((place) => [place.id!, place.name!])),
    [places.data]
  )
  const context = useMemo<WalletChartContext>(
    () => ({
      summary: summary.data,
      period: filters.period,
      categoryNames,
      placeNames,
      categoryColor,
      noPlaceLabel: t("budget.picker.noPlace"),
    }),
    [summary.data, filters.period, categoryNames, placeNames, categoryColor, t]
  )

  function persist(nextCharts: ChartPresetItem[], nextFilters: TransactionFilters) {
    savePreset({ charts: nextCharts, filters: nextFilters })
  }

  function updateCharts(next: ChartPresetItem[]) {
    persist(next, storedFilters ?? filters)
  }

  return (
    <div className="flex min-h-full flex-col gap-4">
      <h1 className="sr-only">{t("nav.wallet")}</h1>
      <ChartsPanel
        page="wallet"
        charts={charts}
        renderChart={(chart, size) => (
          <ChartView page="wallet" chart={chart} size={size} context={context} />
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
      />
      <FilterBar
        filters={filters}
        onChange={(next) => persist(charts, next)}
        onAddChart={() => setAddOpen(true)}
        addChartDisabled={charts.length >= catalogSize("wallet")}
      />
      <TransactionsTable
        rows={transactions.data ?? NO_ITEMS}
        isPending={!filtersReady || transactions.isPending}
        isError={transactions.isError}
        hasMore={transactions.hasNextPage}
        isFetchingMore={transactions.isFetchingNextPage}
        onLoadMore={() => void transactions.fetchNextPage()}
      />
      <AddChartDialog
        page="wallet"
        charts={charts}
        open={addOpen}
        onOpenChange={setAddOpen}
        onAdd={updateCharts}
      />
    </div>
  )
}
