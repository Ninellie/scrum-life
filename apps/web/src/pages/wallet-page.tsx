import { useState } from "react"
import { ChevronLeftIcon, ChevronRightIcon, WalletIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Link } from "react-router"

import { BudgetOverview } from "@/budget/budget-overview"
import { formatAmount } from "@/budget/budget-utils"
import { CsvImportDialog } from "@/budget/csv-import"
import { PeriodPicker, type Period } from "@/budget/period-picker"
import { TransactionsTable } from "@/budget/transactions-table"
import { useBudgetSummary } from "@/budget/use-budget"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { formatSprintRange, getSprintStatus, todayUtc } from "@/sprints/sprint-utils"
import { SprintStatusBadge } from "@/sprints/sprint-status-badge"
import { useSprint, useSprintList, type Sprint } from "@/sprints/use-sprints"

function pickDefaultDate(sprint: Sprint | undefined) {
  const today = todayUtc()
  if (!sprint) {
    return today
  }

  return today >= sprint.startDate! && today <= sprint.endDate! ? today : sprint.startDate!
}

function TotalBalance() {
  const { i18n, t } = useTranslation()
  const total = useBudgetSummary()

  if (!total.data) {
    return null
  }

  return (
    <div className="flex items-baseline gap-2">
      <span className="text-sm text-muted-foreground">{t("budget.balance")}</span>
      <span
        className={
          total.data.balance! < 0
            ? "text-xl font-medium tabular-nums text-destructive"
            : "text-xl font-medium tabular-nums"
        }
      >
        {formatAmount(total.data.balance!, i18n.language)}
      </span>
    </div>
  )
}

export function WalletPage() {
  const { i18n, t } = useTranslation()
  const list = useSprintList()
  const current = useSprint("current")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [isPeriodMode, setIsPeriodMode] = useState(false)
  const [period, setPeriod] = useState<Period>({})

  if (list.isPending || current.isPending) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Spinner className="size-6" />
      </div>
    )
  }

  const sprints = list.data?.pages.flatMap((page) => page.items ?? []) ?? []
  const sprint = sprints.find((item) => item.id === selectedId) ?? current.data ?? sprints[0]

  const index = sprint ? sprints.findIndex((item) => item.id === sprint.id) : -1
  const older = index >= 0 ? sprints[index + 1] : undefined
  const newer = index > 0 ? sprints[index - 1] : undefined
  const canLoadOlder = index === sprints.length - 1 && list.hasNextPage

  const range: Period | null = isPeriodMode
    ? period
    : sprint
      ? { from: sprint.startDate!, to: sprint.endDate! }
      : null

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-x-8 gap-y-2">
          <h1 className="text-2xl font-medium">{t("nav.wallet")}</h1>
          <TotalBalance />
        </div>
        <CsvImportDialog />
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-4">
        <div className="flex items-center gap-2">
          <Switch id="period-mode" checked={isPeriodMode} onCheckedChange={setIsPeriodMode} />
          <Label htmlFor="period-mode">{t("budget.period.toggle")}</Label>
        </div>

        {isPeriodMode ? (
          <PeriodPicker period={period} onChange={setPeriod} />
        ) : sprint ? (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              aria-label={t("budget.previousSprint")}
              disabled={!older && !canLoadOlder}
              onClick={() => (older ? setSelectedId(older.id!) : list.fetchNextPage())}
            >
              <ChevronLeftIcon />
            </Button>
            <div className="flex items-center gap-3">
              <SprintStatusBadge status={getSprintStatus(sprint)} />
              <span className="font-medium">{formatSprintRange(sprint, i18n.language)}</span>
            </div>
            <Button
              variant="outline"
              size="icon"
              aria-label={t("budget.nextSprint")}
              disabled={!newer}
              onClick={() => newer && setSelectedId(newer.id!)}
            >
              <ChevronRightIcon />
            </Button>
          </div>
        ) : null}
      </div>

      {range ? (
        <>
          <BudgetOverview from={range.from} to={range.to} />

          <TransactionsTable
            key={isPeriodMode ? "period" : sprint?.id}
            from={range.from}
            to={range.to}
            defaultDate={pickDefaultDate(isPeriodMode ? undefined : sprint)}
          />
        </>
      ) : (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <WalletIcon />
            </EmptyMedia>
            <EmptyTitle>{t("budget.noSprintTitle")}</EmptyTitle>
            <EmptyDescription>{t("budget.noSprintDescription")}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild>
              <Link to="/sprints">{t("nav.sprints")}</Link>
            </Button>
          </EmptyContent>
        </Empty>
      )}
    </div>
  )
}
