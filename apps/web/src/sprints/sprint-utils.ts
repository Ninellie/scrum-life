import type { Sprint } from "@/sprints/use-sprints"

export type SprintStatus = "current" | "upcoming" | "past"

const MS_PER_DAY = 24 * 60 * 60 * 1000

function toUtcDate(date: string) {
  return new Date(`${date}T00:00:00Z`)
}

export function todayUtc() {
  return new Date().toISOString().slice(0, 10)
}

export function getSprintStatus(sprint: Sprint, today = todayUtc()): SprintStatus {
  if (today < sprint.startDate!) {
    return "upcoming"
  }

  return today > sprint.endDate! ? "past" : "current"
}

export function getSprintLengthDays(sprint: Sprint) {
  const span = toUtcDate(sprint.endDate!).getTime() - toUtcDate(sprint.startDate!).getTime()
  return Math.round(span / MS_PER_DAY) + 1
}

export function getSprintDayNumber(sprint: Sprint, today = todayUtc()) {
  const elapsed = toUtcDate(today).getTime() - toUtcDate(sprint.startDate!).getTime()
  return Math.round(elapsed / MS_PER_DAY) + 1
}

export function diffDays(from: string, to: string) {
  return Math.round((toUtcDate(to).getTime() - toUtcDate(from).getTime()) / MS_PER_DAY)
}

export function sprintDistanceDays(sprint: Sprint, today: string) {
  if (today < sprint.startDate!) {
    return diffDays(today, sprint.startDate!)
  }

  if (today > sprint.endDate!) {
    return diffDays(sprint.endDate!, today)
  }

  return 0
}

export function closestSprint(first: Sprint | null, second: Sprint | null, today: string) {
  if (!first) {
    return second
  }

  if (!second) {
    return first
  }

  return sprintDistanceDays(first, today) <= sprintDistanceDays(second, today) ? first : second
}

export function addDays(date: string, days: number) {
  return new Date(toUtcDate(date).getTime() + days * MS_PER_DAY)
    .toISOString()
    .slice(0, 10)
}

export function formatSprintRange(sprint: Sprint, language: string) {
  const formatter = new Intl.DateTimeFormat(language, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  })
  return formatter.formatRange(
    toUtcDate(sprint.startDate!),
    toUtcDate(sprint.endDate!)
  )
}

export function formatSprintDate(date: string, language: string) {
  return new Intl.DateTimeFormat(language, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(toUtcDate(date))
}

export function formatSprintMonth(date: string, language: string) {
  return new Intl.DateTimeFormat(language, {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(toUtcDate(date))
}
