import { useState, type ReactNode } from "react"
import {
  ArrowLeftRightIcon,
  ChevronDownIcon,
  DownloadIcon,
  EllipsisIcon,
  Trash2Icon,
  UploadIcon,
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
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

const KIND_OPTIONS = [
  { value: "all", labelKey: "budget.filter.all", icon: ArrowLeftRightIcon },
  { value: "income", labelKey: "budget.type.income", icon: TrendingUpIcon },
  { value: "expense", labelKey: "budget.type.expense", icon: TrendingDownIcon },
] as const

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
  const [isImportOpen, setIsImportOpen] = useState(false)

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
  const kindOption = KIND_OPTIONS.find((option) => option.value === filters.kind) ?? KIND_OPTIONS[0]
  const KindIcon = kindOption.icon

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
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="toolbar"
            size="sm"
            className="font-normal"
            aria-pressed={filters.kind !== "all"}
          >
            <KindIcon />
            {t(kindOption.labelKey)}
            <ChevronDownIcon className="text-muted-foreground" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-44">
          <DropdownMenuRadioGroup
            value={filters.kind}
            onValueChange={(kind) => kind && onChange({ ...filters, kind: kind as KindFilter })}
          >
            {KIND_OPTIONS.map(({ value, labelKey, icon: Icon }) => (
              <DropdownMenuRadioItem key={value} value={value}>
                <Icon />
                {t(labelKey)}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <MultiSelectFilter
        label={t("budget.filter.places")}
        options={placeOptions}
        selected={filters.placeIds}
        onChange={(placeIds) => onChange({ ...filters, placeIds })}
      />
      <div className="ml-auto flex items-center gap-2">
        <AddChartButtons page="wallet" charts={charts} onAdd={onAddCharts} />
        <CreateTransactionDialog />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="toolbar" size="icon" className="size-[30px]" aria-label={t("budget.moreActions")}>
              <EllipsisIcon />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuItem onSelect={() => setIsImportOpen(true)}>
              <UploadIcon />
              {t("budget.import.title")}
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={exportDisabled}
              onSelect={() => void handleExport("filtered")}
            >
              <DownloadIcon />
              {t("budget.export.filtered")}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void handleExport("all")}>
              <DownloadIcon />
              {t("budget.export.all")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => setIsDeleteOpen(true)}>
              <Trash2Icon />
              {t("budget.deleteAll.menuItem")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <CsvImportDialog open={isImportOpen} onOpenChange={setIsImportOpen} />
      <DeleteAllTransactionsDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen} />
    </div>
  )
}
