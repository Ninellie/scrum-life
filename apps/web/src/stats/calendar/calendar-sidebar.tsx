import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { CalendarNavPanel } from "@/stats/calendar/calendar-nav-panel"
import { CreateStatDialog } from "@/stats/create-stat-dialog"
import { todayLocal } from "@/budget/budget-utils"
import type { Stat } from "@/stats/use-stats"

function parseUtc(date: string) {
  return new Date(`${date}T00:00:00Z`)
}

type CalendarSidebarProps = {
  firstDay: string
  lastDay: string
  onToday: () => void
  onShiftWeeks: (weeks: number) => void
  onSelectDate: (date: string) => void
  onCreated: (stat: Stat) => void
}

export function CalendarSidebar({
  firstDay,
  lastDay,
  onToday,
  onShiftWeeks,
  onSelectDate,
  onCreated,
}: CalendarSidebarProps) {
  const { i18n, t } = useTranslation()
  const label = new Intl.DateTimeFormat(i18n.language, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).formatRange(parseUtc(firstDay), parseUtc(lastDay))

  return (
    <aside className="flex w-64 shrink-0 flex-col gap-4 overflow-y-auto border-r p-3">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-1">
          <Button variant="outline" size="sm" onClick={onToday}>
            {t("stats.calendar.today")}
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t("stats.calendar.previousWeek")}
            onClick={() => onShiftWeeks(-1)}
          >
            <ChevronLeftIcon />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t("stats.calendar.nextWeek")}
            onClick={() => onShiftWeeks(1)}
          >
            <ChevronRightIcon />
          </Button>
          <div className="ml-auto">
            <CreateStatDialog defaultDate={todayLocal()} onCreated={onCreated} />
          </div>
        </div>
        <h2 className="text-sm font-medium tabular-nums">{label}</h2>
      </div>
      <CalendarNavPanel firstDay={firstDay} lastDay={lastDay} onSelectDate={onSelectDate} />
    </aside>
  )
}
