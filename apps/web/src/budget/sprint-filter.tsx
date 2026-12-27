import { useState } from "react"
import { ChevronDownIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import type { Period } from "@/budget/filters"
import type { ViewPeriod } from "@/charts/view-period"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { SprintStatusBadge } from "@/sprints/sprint-status-badge"
import { formatSprintRange, getSprintStatus } from "@/sprints/sprint-utils"
import { useSprintList, type Sprint } from "@/sprints/use-sprints"
import { cn } from "@/lib/utils"

type SprintFilterProps = {
  period: ViewPeriod
  resolved: Period
  /** Local date (yyyy-MM-dd) that defines the current sprint. */
  currentDate: string
  noSprint?: boolean
  onSelect: (period: ViewPeriod) => void
}

function toDates(sprint: Sprint): ViewPeriod {
  return { kind: "dates", from: sprint.startDate!, to: sprint.endDate! }
}

function formatResolvedRange(period: Period, language: string) {
  if (!period.from && !period.to) {
    return ""
  }

  const formatter = new Intl.DateTimeFormat(language, {
    day: "numeric",
    month: "short",
    year: "numeric",
  })

  if (period.from && period.to) {
    return formatter.formatRange(new Date(`${period.from}T00:00:00`), new Date(`${period.to}T00:00:00`))
  }

  if (period.from) {
    return formatter.format(new Date(`${period.from}T00:00:00`))
  }

  return formatter.format(new Date(`${period.to}T00:00:00`))
}

export function SprintFilter({
  period,
  resolved,
  currentDate,
  noSprint = false,
  onSelect,
}: SprintFilterProps) {
  const { i18n, t } = useTranslation()
  const [open, setOpen] = useState(false)
  const list = useSprintList()

  const sprints = list.data?.pages.flatMap((page) => page.items ?? []) ?? []
  const selected = sprints.find(
    (sprint) => sprint.startDate === resolved.from && sprint.endDate === resolved.to
  )

  const modeLabel =
    period.kind === "currentSprint"
      ? t("budget.filter.current")
      : period.kind === "previousSprint"
        ? t("budget.filter.previous")
        : period.kind === "nextSprint"
          ? t("budget.filter.next")
          : null
  const datesLabel = noSprint ? "" : formatResolvedRange(resolved, i18n.language)
  const triggerLabel = modeLabel
    ? datesLabel
      ? `${modeLabel} · ${datesLabel}`
      : modeLabel
    : selected
      ? formatSprintRange(selected, i18n.language)
      : t("budget.filter.sprint")

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="toolbar"
          size="sm"
          className="max-w-[calc(100vw-5.5rem)] font-normal md:max-w-none"
          aria-pressed={Boolean(modeLabel || selected)}
        >
          <span className="truncate">{triggerLabel}</span>
          <ChevronDownIcon className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 max-w-[calc(100vw-2rem)] gap-2 p-2" align="start">
        <div className="grid grid-cols-3 gap-1">
          <Button
            variant={period.kind === "currentSprint" ? "default" : "outline"}
            size="xs"
            onClick={() => onSelect({ kind: "currentSprint" })}
          >
            {t("budget.filter.current")}
          </Button>
          <Button
            variant={period.kind === "previousSprint" ? "default" : "outline"}
            size="xs"
            onClick={() => onSelect({ kind: "previousSprint" })}
          >
            {t("budget.filter.previous")}
          </Button>
          <Button
            variant={period.kind === "nextSprint" ? "default" : "outline"}
            size="xs"
            onClick={() => onSelect({ kind: "nextSprint" })}
          >
            {t("budget.filter.next")}
          </Button>
        </div>
        <ul className="flex max-h-64 flex-col gap-0.5 overflow-y-auto">
          {sprints.map((sprint) => {
            const isSelected = sprint.id === selected?.id

            return (
              <li key={sprint.id}>
                <button
                  type="button"
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm outline-none hover:bg-muted focus-visible:bg-muted",
                    isSelected && "bg-muted font-medium"
                  )}
                  onClick={() => {
                    onSelect(toDates(sprint))
                    setOpen(false)
                  }}
                >
                  <span className="truncate">{formatSprintRange(sprint, i18n.language)}</span>
                  <SprintStatusBadge status={getSprintStatus(sprint, currentDate)} />
                </button>
              </li>
            )
          })}
        </ul>
        {list.hasNextPage ? (
          <Button
            variant="ghost"
            size="sm"
            disabled={list.isFetchingNextPage}
            onClick={() => void list.fetchNextPage()}
          >
            {t("common.loadMore")}
            {list.isFetchingNextPage ? <Badge variant="secondary">…</Badge> : null}
          </Button>
        ) : null}
      </PopoverContent>
    </Popover>
  )
}
