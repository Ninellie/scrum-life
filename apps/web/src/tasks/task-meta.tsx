import { CalendarIcon, ClockIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { formatDay, todayLocal } from "@/budget/budget-utils"
import { cn } from "@/lib/utils"
import { formatHours } from "@/tasks/task-utils"
import type { Task } from "@/tasks/use-tasks"

/** Planned date; an open task whose date has passed stands out. */
export function TaskDate({ task }: { task: Task }) {
  const { i18n } = useTranslation()
  if (!task.deadlineDate) {
    return null
  }

  const overdue = !task.completedAt && task.deadlineDate < todayLocal()

  return (
    <span
      className={cn("inline-flex items-center gap-1 tabular-nums", overdue && "text-destructive")}
    >
      <CalendarIcon className="size-3" />
      {formatDay(task.deadlineDate, i18n.language)}
    </span>
  )
}

/** Hours of the linked events against the estimate. */
export function TaskTime({ task }: { task: Task }) {
  const { i18n, t } = useTranslation()
  const spent = task.eventMinutes ?? 0
  const estimate = task.storyMinutes ?? 0
  if (spent === 0 && estimate === 0) {
    return null
  }

  const spentText = formatHours(spent, i18n.language)
  const estimateText = formatHours(estimate, i18n.language)

  return (
    <span className="inline-flex items-center gap-1 tabular-nums">
      <ClockIcon className="size-3" />
      {estimate === 0
        ? t("tasks.hours", { hours: spentText })
        : spent === 0
          ? t("tasks.hours", { hours: estimateText })
          : t("tasks.hoursOf", { spent: spentText, estimate: estimateText })}
    </span>
  )
}
