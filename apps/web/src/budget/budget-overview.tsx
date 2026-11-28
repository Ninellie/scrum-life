import { useTranslation } from "react-i18next"

import { DonutCard, type DonutSlice } from "@/budget/donut-card"
import { useBudgetSummary, useCategories } from "@/budget/use-budget"
import { Skeleton } from "@/components/ui/skeleton"

type BudgetOverviewProps = {
  from?: string
  to?: string
}

export function BudgetOverview({ from, to }: BudgetOverviewProps) {
  const { t } = useTranslation()
  const summary = useBudgetSummary(from, to)
  const categories = useCategories()

  if (!summary.data || !categories.data) {
    return (
      <div className="grid shrink-0 gap-4 md:grid-cols-2">
        <Skeleton className="h-44 rounded-xl" />
        <Skeleton className="h-44 rounded-xl" />
      </div>
    )
  }

  const names = new Map(categories.data.map((category) => [category.id, category.name!]))
  const toSlices = (type: "income" | "expense"): DonutSlice[] =>
    (summary.data.categories ?? [])
      .filter((total) => total.type === type)
      .map((total) => ({
        id: total.categoryId!,
        name: names.get(total.categoryId) ?? "…",
        total: total.total!,
      }))

  return (
    <div className="grid shrink-0 gap-4 md:grid-cols-2">
      <DonutCard title={t("budget.summary.income")} slices={toSlices("income")} />
      <DonutCard title={t("budget.summary.expense")} slices={toSlices("expense")} />
    </div>
  )
}
