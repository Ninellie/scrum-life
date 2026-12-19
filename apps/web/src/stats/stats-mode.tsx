import { useMemo, useState } from "react"
import { useTranslation } from "react-i18next"

import { useCurrentUser } from "@/auth/use-auth"
import { todayLocal } from "@/budget/budget-utils"
import { DayLineCard } from "@/budget/day-line-card"
import { fillDays } from "@/budget/filters"
import { useSprint } from "@/sprints/use-sprints"
import { HoursDonutCard } from "@/stats/hours-donut-card"
import { StatFilterBar } from "@/stats/stat-filter-bar"
import {
  DEFAULT_STAT_FILTERS,
  type ResolvedStatFilters,
  type StatFilters,
} from "@/stats/stat-filters"
import { useStatFormat } from "@/stats/stat-format"
import { useCategoryColor } from "@/stats/stat-colors"
import { shiftDate, weekStartOf } from "@/stats/stat-time"
import { StatsTable } from "@/stats/stats-table"
import { loadStatFilters, saveStatFilters } from "@/stats/stats-filters-storage"
import { useStatCategories, useStats, useStatsSummary } from "@/stats/use-stats"

const NO_ITEMS: never[] = []

export function StatsMode() {
  const { t } = useTranslation()
  const format = useStatFormat()
  const today = todayLocal()
  const sprint = useSprint("current", today)
  const categories = useStatCategories()
  const colorOf = useCategoryColor()
  const user = useCurrentUser()
  const userId = user.data?.id
  const [custom, setCustom] = useState<StatFilters | null>(() => loadStatFilters(userId))

  function updateFilters(next: StatFilters) {
    setCustom(next)
    saveStatFilters(userId, next)
  }

  const filters = useMemo<StatFilters>(() => {
    if (!custom) {
      return DEFAULT_STAT_FILTERS
    }

    if (!categories.data) {
      return custom
    }

    const known = new Set(categories.data.map((category) => category.id))
    return {
      ...custom,
      categoryIds: custom.categoryIds.filter((id) => known.has(id)),
    }
  }, [custom, categories.data])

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
  const ready = filters.period.kind === "dates" || !sprint.isPending

  const stats = useStats(resolved, ready)
  const summary = useStatsSummary(resolved, ready)

  const usefulPoints = useMemo(
    () =>
      fillDays(
        (summary.data?.days ?? []).map((day) => ({
          date: day.date,
          total: day.usefulPoints,
        })),
        resolved.period
      ),
    [summary.data, resolved.period]
  )
  const realPoints = useMemo(
    () =>
      fillDays(
        (summary.data?.days ?? []).map((day) => ({
          date: day.date,
          total: day.realPoints,
        })),
        resolved.period
      ),
    [summary.data, resolved.period]
  )
  const names = useMemo(
    () => new Map((categories.data ?? []).map((category) => [category.id!, category.name!])),
    [categories.data]
  )

  return (
    <>
      <DayLineCard title={t("stats.chart.useful")} points={usefulPoints} format={format.points} />
      <DayLineCard title={t("stats.chart.real")} points={realPoints} format={format.points} />
      <HoursDonutCard
        categories={summary.data?.categories ?? NO_ITEMS}
        totalMinutes={summary.data?.totalMinutes ?? 0}
        names={names}
        colorOf={colorOf}
      />
      <StatFilterBar filters={filters} resolved={resolved} today={today} onChange={updateFilters} />
      <StatsTable
        rows={stats.data ?? NO_ITEMS}
        isPending={!ready || stats.isPending}
        isError={stats.isError}
        hasMore={stats.hasNextPage}
        isFetchingMore={stats.isFetchingNextPage}
        onLoadMore={() => void stats.fetchNextPage()}
      />
    </>
  )
}
