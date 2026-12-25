import { useState, type ReactNode } from "react"
import {
  ArrowLeftRightIcon,
  DownloadIcon,
  EllipsisIcon,
  Trash2Icon,
  TrendingDownIcon,
  TrendingUpIcon,
} from "lucide-react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { useCategoryColor } from "@/budget/category-color"
import { CreateTransactionDialog } from "@/budget/create-transaction-dialog"
import { CsvImportDialog } from "@/budget/csv-import"
import { DeleteAllTransactionsDialog } from "@/budget/delete-all-transactions-dialog"
import type { KindFilter, Period, StoredWalletFilters, TransactionFilters } from "@/budget/filters"
import { MultiSelectFilter } from "@/budget/multi-select-filter"
import { PeriodPicker } from "@/budget/period-picker"
import { SprintFilter } from "@/budget/sprint-filter"
import { downloadTransactionsCsv, useCategories, usePlaces } from "@/budget/use-budget"
import { AddChartButtons } from "@/charts/add-chart-dialog"
import type { ChartPresetItem } from "@/charts/types"
import type { ViewPeriod } from "@/charts/view-period"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

type FilterBarProps = {
  filters: StoredWalletFilters
  resolved: TransactionFilters
  resolvedPeriod: Period
  today: string
  noSprint?: boolean
  exportDisabled?: boolean
  onChange: (filters: StoredWalletFilters) => void
  charts: ChartPresetItem[]
  onAddCharts: (charts: ChartPresetItem[]) => void
  viewSwitcher?: ReactNode
}

export function FilterBar({
  filters,
  resolved,
  resolvedPeriod,
  today,
  noSprint = false,
  exportDisabled = false,
  onChange,
  charts,
  onAddCharts,
  viewSwitcher,
}: FilterBarProps) {
  const { t } = useTranslation()
  const categories = useCategories()
  const places = usePlaces()
  const categoryColor = useCategoryColor()
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)

  const categoryOptions = (categories.data ?? []).map(
    (category) => ({
      id: category.id!,
      name: category.name!,
      color: categoryColor(category.id!),
    })
  )
  const placeOptions = (places.data ?? []).map((place) => ({
    id: place.id!,
    name: place.name!,
  }))

  async function handleExport(scope: "filtered" | "all") {
    try {
      await downloadTransactionsCsv(scope, resolved)
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t("common.error"))
    }
  }

  function changePeriod(period: ViewPeriod) {
    onChange({ ...filters, period })
  }

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2">
      {viewSwitcher}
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
        selected={filters.categoryIds}
        onChange={(categoryIds) => onChange({ ...filters, categoryIds })}
      />
      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        value={filters.kind}
        onValueChange={(kind) => kind && onChange({ ...filters, kind: kind as KindFilter })}
      >
        <ToggleGroupItem value="all" aria-label={t("budget.filter.all")} title={t("budget.filter.all")}>
          <ArrowLeftRightIcon />
        </ToggleGroupItem>
        <ToggleGroupItem
          value="income"
          aria-label={t("budget.type.income")}
          title={t("budget.type.income")}
        >
          <TrendingUpIcon />
        </ToggleGroupItem>
        <ToggleGroupItem
          value="expense"
          aria-label={t("budget.type.expense")}
          title={t("budget.type.expense")}
        >
          <TrendingDownIcon />
        </ToggleGroupItem>
      </ToggleGroup>
      <MultiSelectFilter
        label={t("budget.filter.places")}
        options={placeOptions}
        selected={filters.placeIds}
        onChange={(placeIds) => onChange({ ...filters, placeIds })}
      />
      <div className="ml-auto flex items-center gap-2">
        <AddChartButtons page="wallet" charts={charts} onAdd={onAddCharts} />
        <CreateTransactionDialog />
        <CsvImportDialog />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon" aria-label={t("budget.export.title")}>
              <DownloadIcon />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem
              disabled={exportDisabled}
              onSelect={() => void handleExport("filtered")}
            >
              {t("budget.export.filtered")}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void handleExport("all")}>
              {t("budget.export.all")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon" aria-label={t("budget.moreActions")}>
              <EllipsisIcon />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuItem variant="destructive" onSelect={() => setIsDeleteOpen(true)}>
              <Trash2Icon />
              {t("budget.deleteAll.menuItem")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <DeleteAllTransactionsDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen} />
    </div>
  )
}
