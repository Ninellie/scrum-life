import { useTranslation } from "react-i18next"

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { addDays, formatSprintDate, todayUtc } from "@/sprints/sprint-utils"
import type { Sprint } from "@/sprints/use-sprints"

type DayKind = "past" | "current" | "future"

function sprintDays(sprint: Sprint) {
  const days: string[] = []
  for (let date = sprint.startDate!; date <= sprint.endDate!; date = addDays(date, 1)) {
    days.push(date)
  }
  return days
}

function dayKind(date: string, today: string): DayKind {
  if (date < today) {
    return "past"
  }

  return date === today ? "current" : "future"
}

const DAY_STRIP_CLASS: Record<DayKind, string> = {
  past: "h-2 bg-primary",
  current: "h-3.5 bg-primary",
  future: "h-2 bg-foreground/12",
}

export function SprintDaysPanel({ sprint }: { sprint: Sprint }) {
  const { t, i18n } = useTranslation()
  const today = todayUtc()
  const days = sprintDays(sprint)

  return (
    <div
      className="flex h-6 w-full items-center gap-0.5 lg:gap-8"
      role="list"
      aria-label={t("sprints.daysPanel")}
    >
      {days.map((date, index) => {
        const kind = dayKind(date, today)
        const label = t(`sprints.dayKind.${kind}`, {
          date: formatSprintDate(date, i18n.language),
        })
        const weekBreak = index > 0 && index % 7 === 0

        return (
          <Tooltip key={date}>
            <TooltipTrigger asChild>
              <div
                role="listitem"
                aria-label={label}
                className={cn(
                  "min-w-0 flex-1 origin-center rounded-none transition-transform duration-150 ease-out hover:scale-y-[1.75] motion-reduce:transition-none motion-reduce:hover:scale-y-100",
                  DAY_STRIP_CLASS[kind],
                  weekBreak && "ml-2 lg:ml-6"
                )}
              />
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
          </Tooltip>
        )
      })}
    </div>
  )
}
