import { useMemo, useState } from "react"
import { useTranslation } from "react-i18next"

import { BalanceDonutCard } from "@/budget/balance-donut-card"
import { DayLineCard } from "@/budget/day-line-card"
import { FilterBar } from "@/budget/filter-bar"
import { fillDays, runningBalance, type TransactionFilters } from "@/budget/filters"
import { TransactionsTable } from "@/budget/transactions-table"
import { useBudgetSummary, useCategories, usePlaces, useTransactions } from "@/budget/use-budget"
import { loadWalletFilters, saveWalletFilters } from "@/budget/wallet-filters-storage"
import { useCurrentUser } from "@/auth/use-auth"
import { useSprint } from "@/sprints/use-sprints"

const NO_ITEMS: never[] = []

export function WalletPage() {
  const { t } = useTranslation()
  const current = useSprint("current")
  const categories = useCategories()
  const places = usePlaces()
  const user = useCurrentUser()
  const userId = user.data?.id
  const [custom, setCustom] = useState<TransactionFilters | null>(() => loadWalletFilters(userId))

  function updateFilters(next: TransactionFilters) {
    setCustom(next)
    saveWalletFilters(userId, next)
  }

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
  }, [custom, defaults, categories.data, places.data])
  const ready = custom !== null || !current.isPending

  const transactions = useTransactions(filters, ready)
  const summary = useBudgetSummary(filters, ready)

  const points = useMemo(
    () => fillDays(summary.data?.days ?? [], filters.period),
    [summary.data, filters.period]
  )
  const balancePoints = useMemo(
    () => runningBalance(points, summary.data?.openingBalance ?? 0),
    [points, summary.data]
  )
  const names = useMemo(
    () => new Map((categories.data ?? []).map((category) => [category.id!, category.name!])),
    [categories.data]
  )

  return (
    <div className="flex min-h-full flex-col gap-4">
      <h1 className="sr-only">{t("nav.wallet")}</h1>
      <DayLineCard title={t("budget.chart.balanceByDay")} points={balancePoints} />
      <DayLineCard title={t("budget.chart.netByDay")} points={points} />
      <BalanceDonutCard
        categories={summary.data?.categories ?? NO_ITEMS}
        balance={summary.data?.balance ?? 0}
        names={names}
      />
      <FilterBar filters={filters} onChange={updateFilters} />
      <TransactionsTable
        rows={transactions.data ?? NO_ITEMS}
        isPending={!ready || transactions.isPending}
        isError={transactions.isError}
        hasMore={transactions.hasNextPage}
        isFetchingMore={transactions.isFetchingNextPage}
        onLoadMore={() => void transactions.fetchNextPage()}
      />
    </div>
  )
}
