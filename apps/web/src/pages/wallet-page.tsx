import { useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { useCurrentUser } from "@/auth/use-auth"
import { todayLocal } from "@/budget/budget-utils"
import { useCategoryColor } from "@/budget/category-color"
import { CreateTransactionDialog } from "@/budget/create-transaction-dialog"
import { FilterBar, WalletPageActions } from "@/budget/filter-bar"
import {
  parseWalletFilters,
  type StoredWalletFilters,
  type TransactionFilters,
} from "@/budget/filters"
import { TransactionsTable } from "@/budget/transactions-table"
import { useBudgetSummary, useCategories, usePlaces, useTransactions } from "@/budget/use-budget"
import type { WalletChartContext } from "@/charts/catalog-wallet"
import { ChartView } from "@/charts/chart-view"
import { ChartsPanel } from "@/charts/charts-panel"
import { SaveViewButton } from "@/charts/save-view-button"
import type { ChartCurve, ChartPresetItem, ChartSize, XScale } from "@/charts/types"
import {
  activeViewOf,
  normalizeCharts,
  usePagePreset,
  useSaveView,
  useViewDraft,
} from "@/charts/use-page-preset"
import { ViewSwitcher } from "@/charts/view-switcher"
import { useResolvedPeriod } from "@/sprints/use-resolved-period"

const NO_ITEMS: never[] = []

const DEFAULT_WALLET_FILTERS: StoredWalletFilters = {
  period: { kind: "currentSprint" },
  categoryIds: [],
  placeIds: [],
  kind: "all",
}

export function WalletPage() {
  const { t } = useTranslation()
  const today = todayLocal()
  const categories = useCategories()
  const places = usePlaces()
  const categoryColor = useCategoryColor()
  const user = useCurrentUser()
  const userId = user.data?.id
  const presetQuery = usePagePreset(userId, "wallet")
  const activeView = activeViewOf(presetQuery.data)
  const savedCharts = normalizeCharts(activeView?.charts)
  const savedFilters = parseWalletFilters(activeView?.filters) ?? DEFAULT_WALLET_FILTERS
  const draft = useViewDraft(activeView?.id, savedCharts, savedFilters)
  const saveView = useSaveView(userId, "wallet", activeView?.id, activeView?.name ?? undefined)
  const [saving, setSaving] = useState(false)
  const charts = draft.charts
  const storedFilters = draft.filters

  const filters = useMemo(() => {
    const custom = storedFilters
    const categoryIds = new Set(categories.data?.map((category) => category.id))
    const placeIds = new Set(places.data?.map((place) => place.id))
    return {
      ...custom,
      categoryIds: categories.data
        ? custom.categoryIds.filter((id) => categoryIds.has(id))
        : custom.categoryIds,
      placeIds: places.data ? custom.placeIds.filter((id) => placeIds.has(id)) : custom.placeIds,
    }
  }, [storedFilters, categories.data, places.data])

  const resolvedPeriod = useResolvedPeriod(filters.period, "all")
  const noSprint = resolvedPeriod.status === "noSprint"
  const resolved = useMemo<TransactionFilters>(
    () => ({
      period: resolvedPeriod.period,
      categoryIds: filters.categoryIds,
      placeIds: filters.placeIds,
      kind: filters.kind,
    }),
    [filters, resolvedPeriod.period]
  )
  const filtersReady =
    Boolean(userId) && !presetQuery.isPending && resolvedPeriod.status !== "loading"
  const dataEnabled = filtersReady && resolvedPeriod.status === "ready"
  const chartsReady = dataEnabled && charts.length > 0

  const transactions = useTransactions(resolved, dataEnabled)
  const summary = useBudgetSummary(resolved, chartsReady)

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
      period: resolved.period,
      categoryNames,
      placeNames,
      categoryColor,
      noPlaceLabel: t("budget.picker.noPlace"),
    }),
    [summary.data, resolved.period, categoryNames, placeNames, categoryColor, t]
  )

  function persist(nextCharts: ChartPresetItem[], nextFilters: StoredWalletFilters) {
    draft.update({ charts: nextCharts, filters: nextFilters })
  }

  function updateCharts(next: ChartPresetItem[]) {
    persist(next, storedFilters)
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

  return (
    <div className="flex min-h-full flex-col gap-4">
      <h1 className="sr-only">{t("nav.wallet")}</h1>
      {noSprint ? <p className="text-sm text-muted-foreground">{t("charts.noSprint")}</p> : null}
      {resolvedPeriod.status === "error" ? (
        <p className="text-sm text-destructive">{t("common.error")}</p>
      ) : null}
      {userId && presetQuery.data ? (
        <ViewSwitcher
          userId={userId}
          page="wallet"
          data={presetQuery.data}
          snapshot={{ charts, filters: storedFilters }}
          saveAction={
            <SaveViewButton dirty={draft.dirty} pending={saving} onSave={() => void saveChanges()} />
          }
          pageActions={
            <WalletPageActions
              resolved={resolved}
              exportDisabled={noSprint}
              charts={charts}
              onAddCharts={updateCharts}
            />
          }
          createAction={<CreateTransactionDialog />}
        >
          <FilterBar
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
            <WalletPageActions
              resolved={resolved}
              exportDisabled={noSprint}
              charts={charts}
              onAddCharts={updateCharts}
            />
            <CreateTransactionDialog />
          </div>
          <FilterBar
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
      )}
      <TransactionsTable
        rows={noSprint ? NO_ITEMS : (transactions.data ?? NO_ITEMS)}
        isPending={!filtersReady || (!noSprint && transactions.isPending)}
        isError={transactions.isError || resolvedPeriod.status === "error"}
        hasMore={!noSprint && transactions.hasNextPage}
        isFetchingMore={transactions.isFetchingNextPage}
        onLoadMore={() => void transactions.fetchNextPage()}
      />
    </div>
  )
}
