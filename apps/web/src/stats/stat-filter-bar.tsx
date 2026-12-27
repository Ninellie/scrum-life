import { useState } from "react"
import { DownloadIcon, EllipsisIcon, Trash2Icon, UploadIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import type { Period } from "@/budget/filters"
import { MultiSelectFilter } from "@/budget/multi-select-filter"
import { PeriodPicker } from "@/budget/period-picker"
import { SprintFilter } from "@/budget/sprint-filter"
import { AddChartButtons } from "@/charts/add-chart-dialog"
import type { ChartPresetItem } from "@/charts/types"
import type { ViewPeriod } from "@/charts/view-period"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { DeleteAllStatsDialog } from "@/stats/delete-all-stats-dialog"
import type { ResolvedStatFilters, StatFilters } from "@/stats/stat-filters"
import { StatsCsvImportDialog } from "@/stats/stats-csv-import"
import { downloadStatsCsv, useStatCategories } from "@/stats/use-stats"
import { NEUTRAL_COLOR } from "@/lib/category-colors"

const UNCATEGORIZED_ID = "__uncategorized__"

type StatFilterBarProps = {
  filters: StatFilters
  resolvedPeriod: Period
  /** Local date (yyyy-MM-dd) that defines the current sprint. */
  today: string
  noSprint?: boolean
  onChange: (filters: StatFilters) => void
}

type StatPageActionsProps = {
  resolved: ResolvedStatFilters
  exportDisabled?: boolean
  charts: ChartPresetItem[]
  onAddCharts: (charts: ChartPresetItem[]) => void
}

export function StatFilterBar({
  filters,
  resolvedPeriod,
  today,
  noSprint = false,
  onChange,
}: StatFilterBarProps) {
  const { t } = useTranslation()
  const categories = useStatCategories()

  const categoryOptions = [
    {
      id: UNCATEGORIZED_ID,
      name: t("stats.category.none"),
      color: NEUTRAL_COLOR,
    },
    ...(categories.data ?? []).map((category) => ({
      id: category.id!,
      name: category.name!,
      color: category.color!,
    })),
  ]
  const selected = filters.uncategorized
    ? [UNCATEGORIZED_ID, ...filters.categoryIds]
    : filters.categoryIds

  function changePeriod(period: ViewPeriod) {
    onChange({ ...filters, period })
  }

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2">
      <PeriodPicker
        period={resolvedPeriod}
        onChange={(period) => changePeriod({ kind: "dates", ...period })}
      />
      <SprintFilter
        period={filters.period}
        resolved={resolvedPeriod}
        currentDate={today}
        noSprint={noSprint}
        onSelect={changePeriod}
      />
      <MultiSelectFilter
        label={t("budget.filter.categories")}
        options={categoryOptions}
        selected={selected}
        onChange={(next) =>
          onChange({
            ...filters,
            categoryIds: next.filter((id) => id !== UNCATEGORIZED_ID),
            uncategorized: next.includes(UNCATEGORIZED_ID),
          })
        }
      />
    </div>
  )
}

export function StatPageActions({
  resolved,
  exportDisabled = false,
  charts,
  onAddCharts,
}: StatPageActionsProps) {
  const { t } = useTranslation()
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [isImportOpen, setIsImportOpen] = useState(false)

  async function handleExport(scope: "filtered" | "all") {
    try {
      await downloadStatsCsv(scope, resolved)
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t("common.error"))
    }
  }

  return (
    <>
      <AddChartButtons page="stats" charts={charts} onAdd={onAddCharts} />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="toolbar"
            size="icon"
            className="size-[30px]"
            aria-label={t("stats.more")}
            title={t("stats.more")}
          >
            <EllipsisIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuItem onSelect={() => setIsImportOpen(true)}>
            <UploadIcon />
            {t("stats.import.title")}
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={exportDisabled}
            onSelect={() => void handleExport("filtered")}
          >
            <DownloadIcon />
            {t("stats.export.filtered")}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void handleExport("all")}>
            <DownloadIcon />
            {t("stats.export.all")}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setIsDeleteOpen(true)}>
            <Trash2Icon />
            {t("stats.deleteAll.menuItem")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <StatsCsvImportDialog open={isImportOpen} onOpenChange={setIsImportOpen} />
      <DeleteAllStatsDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen} />
    </>
  )
}
