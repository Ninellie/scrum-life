import { todayLocal } from "@/budget/budget-utils"
import type { Period } from "@/budget/filters"
import { isRelativePeriod, relativeOffset, type ViewPeriod } from "@/charts/view-period"
import { useRelativeSprint } from "@/sprints/use-sprints"
import { shiftDate, weekStartOf } from "@/stats/stat-time"

export type ResolvedPeriodStatus = "loading" | "ready" | "noSprint" | "error"

export type ResolvedPeriod = {
  status: ResolvedPeriodStatus
  period: Period
}

export function useResolvedPeriod(
  period: ViewPeriod,
  missingCurrent: "week" | "all"
): ResolvedPeriod {
  const today = todayLocal()
  const relative = isRelativePeriod(period)
  const offset = relative ? relativeOffset(period) : 0
  const query = useRelativeSprint(offset, today, relative)

  if (period.kind === "dates") {
    return { status: "ready", period: { from: period.from, to: period.to } }
  }

  if (query.isPending) {
    return { status: "loading", period: {} }
  }

  if (query.isError) {
    return { status: "error", period: {} }
  }

  if (query.data) {
    return {
      status: "ready",
      period: { from: query.data.startDate!, to: query.data.endDate! },
    }
  }

  if (period.kind === "currentSprint") {
    if (missingCurrent === "week") {
      const weekStart = weekStartOf(today)
      return { status: "ready", period: { from: weekStart, to: shiftDate(weekStart, 6) } }
    }

    return { status: "ready", period: {} }
  }

  return { status: "noSprint", period: {} }
}
