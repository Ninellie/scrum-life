import { useState } from "react"
import { DownloadIcon, EllipsisIcon, Trash2Icon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { MultiSelectFilter } from "@/budget/multi-select-filter"
import { PeriodPicker } from "@/budget/period-picker"
import { SprintFilter } from "@/budget/sprint-filter"
import { AddChartButtons } from "@/charts/add-chart-dialog"
import type { ChartPresetItem } from "@/charts/types"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { CreateStatDialog } from "@/stats/create-stat-dialog"
import { DeleteAllStatsDialog } from "@/stats/delete-all-stats-dialog"
import type { ResolvedStatFilters, StatFilters } from "@/stats/stat-filters"
import { StatsCsvImportDialog } from "@/stats/stats-csv-import"
import { downloadStatsCsv, useStatCategories } from "@/stats/use-stats"
import { NEUTRAL_COLOR } from "@/lib/category-colors"

const UNCATEGORIZED_ID = "__uncategorized__"

type StatFilterBarProps = {
  filters: StatFilters
  resolved: ResolvedStatFilters
  /** Local date (yyyy-MM-dd) that defines the current sprint. */
  today: string
  onChange: (filters: StatFilters) => void
  charts: ChartPresetItem[]
  onAddCharts: (charts: ChartPresetItem[]) => void
}

export function StatFilterBar({
  filters,
  resolved,
  today,
  onChange,
  charts,
  onAddCharts,
}: StatFilterBarProps) {
  const { t } = useTranslation()
  const categories = useStatCategories()
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)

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

  async function handleExport(scope: "filtered" | "all") {
    try {
      await downloadStatsCsv(scope, resolved)
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t("common.error"))
    }
  }

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2">
      <PeriodPicker
        period={resolved.period}
        onChange={(period) => onChange({ ...filters, period: { kind: "dates", ...period } })}
      />
      <SprintFilter
        period={resolved.period}
        currentDate={today}
        onSelect={(period) => onChange({ ...filters, period: { kind: "dates", ...period } })}
        onSelectCurrent={() => onChange({ ...filters, period: { kind: "currentSprint" } })}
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
      <div className="ml-auto flex items-center gap-2">
        <AddChartButtons page="stats" charts={charts} onAdd={onAddCharts} />
        <CreateStatDialog />
        <StatsCsvImportDialog />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              aria-label={t("stats.export.title")}
              title={t("stats.export.title")}
            >
              <DownloadIcon />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem onSelect={() => void handleExport("filtered")}>
              {t("stats.export.filtered")}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void handleExport("all")}>
              {t("stats.export.all")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              aria-label={t("stats.more")}
              title={t("stats.more")}
            >
              <EllipsisIcon />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuItem variant="destructive" onSelect={() => setIsDeleteOpen(true)}>
              <Trash2Icon />
              {t("stats.deleteAll.menuItem")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <DeleteAllStatsDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen} />
    </div>
  )
}
