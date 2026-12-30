import { useState, type FormEvent, type KeyboardEvent } from "react"
import { useTranslation } from "react-i18next"

import { ApiError } from "@/api/api-error"
import { useSprintBudgetSummary } from "@/budget/use-budget"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldError } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useRelativeSprint, useUpdateSprint, type Sprint } from "@/sprints/use-sprints"
import { formatHours, taskProgress } from "@/tasks/task-utils"
import { useSprintTasks } from "@/tasks/use-tasks"

function clampPercent(value: number, total: number) {
  if (total <= 0) {
    return value > 0 ? 100 : 0
  }

  return Math.min(100, (value / total) * 100)
}

function formatBudget(amount: number, language: string) {
  return new Intl.NumberFormat(language, { maximumFractionDigits: 2 }).format(amount)
}

function parsePlan(text: string) {
  const trimmed = text.trim().replace(",", ".")
  if (!trimmed) {
    return undefined
  }

  const value = Number(trimmed)
  if (!Number.isFinite(value) || value < 0) {
    return undefined
  }

  return Math.round(value * 100) / 100
}

type MetricBarProps = {
  value: number
  total: number
  previous: number | null
  previousLabel: string | null
}

function MetricBar({ value, total, previous, previousLabel }: MetricBarProps) {
  const fill = clampPercent(value, total)
  const marker = previous == null ? null : clampPercent(previous, total)

  return (
    <div className="relative flex h-3 items-center">
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div className="h-full bg-primary" style={{ width: `${fill}%` }} />
      </div>
      {marker != null && previousLabel ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <span
              tabIndex={0}
              aria-label={previousLabel}
              className="absolute top-1/2 h-3 w-0.5 -translate-x-1/2 -translate-y-1/2 bg-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/30"
              style={{ left: `${marker}%` }}
            />
          </TooltipTrigger>
          <TooltipContent>{previousLabel}</TooltipContent>
        </Tooltip>
      ) : null}
    </div>
  )
}

type MetricCellProps = {
  value: string
  label: string
  bar?: MetricBarProps
}

function MetricCell({ value, label, bar }: MetricCellProps) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <p className="flex flex-wrap items-baseline gap-2">
        <span className="text-2xl tabular-nums">{value}</span>
        <span className="text-muted-foreground">{label}</span>
      </p>
      {bar ? <MetricBar {...bar} /> : null}
    </div>
  )
}

function PlannedBudgetValue({ sprint }: { sprint: Sprint }) {
  const { t, i18n } = useTranslation()
  const update = useUpdateSprint()
  const planned = sprint.plannedBudget ?? 0
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState("")
  const [localError, setLocalError] = useState<string | null>(null)

  const apiError = update.error instanceof ApiError ? update.error : null
  const fieldErrors = apiError?.fieldErrors.plannedBudget?.map((message) => ({ message }))
  const error = localError
    ? [{ message: localError }]
    : fieldErrors ?? (apiError && !fieldErrors ? [{ message: apiError.message }] : undefined)

  function startEdit() {
    setText(String(planned))
    setLocalError(null)
    update.reset()
    setEditing(true)
  }

  function cancel() {
    setEditing(false)
    setLocalError(null)
    update.reset()
  }

  function save() {
    const parsed = parsePlan(text)
    if (parsed === undefined) {
      setLocalError(t("sprints.invalidPlan"))
      return
    }

    setLocalError(null)
    update.mutate(
      {
        id: sprint.id!,
        startDate: sprint.startDate!,
        endDate: sprint.endDate!,
        plannedBudget: parsed,
      },
      { onSuccess: () => setEditing(false) }
    )
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    save()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      event.preventDefault()
      cancel()
    }
  }

  if (!editing) {
    if (planned === 0) {
      return (
        <Button type="button" variant="outline" size="xs" onClick={startEdit}>
          {t("sprints.setPlan")}
        </Button>
      )
    }

    return (
      <button
        type="button"
        className="text-2xl tabular-nums outline-none focus-visible:ring-3 focus-visible:ring-ring/30"
        aria-label={t("sprints.plannedBudget")}
        onClick={startEdit}
      >
        {formatBudget(planned, i18n.language)}
      </button>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="flex min-w-0 flex-col gap-1">
      <Field data-invalid={Boolean(error)}>
        <Input
          value={text}
          inputMode="decimal"
          autoComplete="off"
          autoFocus
          aria-label={t("sprints.plannedBudget")}
          aria-invalid={Boolean(error)}
          disabled={update.isPending}
          className="h-8 w-24"
          onChange={(event) => setText(event.target.value)}
          onKeyDown={handleKeyDown}
        />
        <FieldError errors={error} />
      </Field>
      {update.isPending ? <Spinner /> : null}
    </form>
  )
}

export function SprintMetrics({ sprint }: { sprint: Sprint }) {
  const { t, i18n } = useTranslation()
  const startDate = sprint.startDate!
  const endDate = sprint.endDate!
  const planned = sprint.plannedBudget ?? 0

  const tasksQuery = useSprintTasks(startDate, endDate)
  const budgetQuery = useSprintBudgetSummary(startDate, endDate)
  const previousQuery = useRelativeSprint(-1, startDate, true)
  const previous = previousQuery.data
  const previousTasks = useSprintTasks(
    previous?.startDate ?? "",
    previous?.endDate ?? "",
    Boolean(previous?.startDate && previous.endDate)
  )
  const previousBudget = useSprintBudgetSummary(
    previous?.startDate ?? "",
    previous?.endDate ?? "",
    Boolean(previous?.startDate && previous.endDate)
  )

  const progress = taskProgress(tasksQuery.data ?? [])
  const previousProgress = previous ? taskProgress(previousTasks.data ?? []) : null
  const expense = budgetQuery.data?.expense ?? 0
  const previousExpense = previous ? (previousBudget.data?.expense ?? 0) : null

  const loadError =
    tasksQuery.error ??
    budgetQuery.error ??
    (previousQuery.error instanceof ApiError && previousQuery.error.status === 404
      ? null
      : previousQuery.error) ??
    previousTasks.error ??
    previousBudget.error

  const hoursValue = `${formatHours(progress.doneMinutes, i18n.language)} / ${formatHours(progress.totalMinutes, i18n.language)}`
  const budgetValue =
    planned === 0
      ? formatBudget(expense, i18n.language)
      : `${formatBudget(expense, i18n.language)} /`

  return (
    <div className="flex flex-col gap-2">
      {loadError ? (
        <Alert variant="destructive">
          <AlertDescription>
            {loadError instanceof ApiError ? loadError.message : t("common.error")}
          </AlertDescription>
        </Alert>
      ) : null}
      <div className="grid gap-6 sm:grid-cols-3">
        <MetricCell
          value={`${progress.done} / ${progress.total}`}
          label={t("sprints.metricsTasks")}
          bar={{
            value: progress.done,
            total: progress.total,
            previous: previousProgress && previousTasks.data ? previousProgress.done : null,
            previousLabel:
              previousProgress && previousTasks.data
                ? t("sprints.previousSprint", { value: previousProgress.done })
                : null,
          }}
        />
        <MetricCell
          value={hoursValue}
          label={t("sprints.metricsHours")}
          bar={{
            value: progress.doneMinutes,
            total: progress.totalMinutes,
            previous:
              previousProgress && previousTasks.data ? previousProgress.doneMinutes : null,
            previousLabel:
              previousProgress && previousTasks.data
                ? t("sprints.previousSprint", {
                    value: formatHours(previousProgress.doneMinutes, i18n.language),
                  })
                : null,
          }}
        />
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-2xl tabular-nums">{budgetValue}</span>
            <PlannedBudgetValue sprint={sprint} />
            <span className="text-muted-foreground">{t("sprints.metricsBudget")}</span>
          </div>
          {planned > 0 ? (
            <MetricBar
              value={expense}
              total={planned}
              previous={previousExpense != null && previousBudget.data ? previousExpense : null}
              previousLabel={
                previousExpense != null && previousBudget.data
                  ? t("sprints.previousSprint", {
                      value: formatBudget(previousExpense, i18n.language),
                    })
                  : null
              }
            />
          ) : null}
        </div>
      </div>
    </div>
  )
}
