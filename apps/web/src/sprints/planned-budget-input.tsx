import { useState } from "react"
import { useTranslation } from "react-i18next"

import { CommitInput } from "@/budget/cell-input"
import { cn } from "@/lib/utils"
import { useUpdateSprint, type Sprint } from "@/sprints/use-sprints"

function parseBudget(text: string) {
  const value = Number(text.trim().replace(/\s/g, "").replace(",", ".") || "0")
  return Number.isFinite(value) && value >= 0 ? Math.round(value * 100) / 100 : null
}

/** Budget plan of the sprint, edited in place. An empty field removes the plan. */
export function PlannedBudgetInput({ sprint, className }: { sprint: Sprint; className?: string }) {
  const { i18n, t } = useTranslation()
  const update = useUpdateSprint()
  const [invalid, setInvalid] = useState(false)
  const planned = sprint.plannedBudget ?? 0
  const text =
    planned > 0
      ? new Intl.NumberFormat(i18n.language, {
          maximumFractionDigits: 2,
          useGrouping: false,
        }).format(planned)
      : ""

  async function save(next: string) {
    const plannedBudget = parseBudget(next)
    setInvalid(plannedBudget === null)
    if (plannedBudget === null) {
      throw new Error(t("sprints.invalidPlan"))
    }

    await update.mutateAsync({
      id: sprint.id!,
      startDate: sprint.startDate!,
      endDate: sprint.endDate!,
      plannedBudget,
    })
  }

  return (
    <CommitInput
      inputMode="decimal"
      autoComplete="off"
      placeholder={t("sprints.setPlan")}
      aria-label={t("sprints.plannedBudget")}
      aria-invalid={invalid || update.isError}
      title={invalid ? t("sprints.invalidPlan") : update.error?.message}
      className={cn("w-28 bg-input/50 tabular-nums", className)}
      value={text}
      onCommit={save}
    />
  )
}
