import { todayLocal } from "@/budget/budget-utils"
import { addDays } from "@/sprints/sprint-utils"
import type { Sprint } from "@/sprints/use-sprints"
import type { Task } from "@/tasks/use-tasks"

export function sprintDays(sprint: Sprint) {
  const days: string[] = []
  for (let date = sprint.startDate!; date <= sprint.endDate!; date = addDays(date, 1)) {
    days.push(date)
  }
  return days
}

export function defaultSprintDeadline(sprint: Sprint, today = todayLocal()) {
  if (today >= sprint.startDate! && today <= sprint.endDate!) {
    return today
  }

  return sprint.startDate!
}

export function groupTasksByDeadline(tasks: Task[]) {
  const groups = new Map<string, Task[]>()

  for (const task of tasks) {
    const date = task.deadlineDate
    if (!date) {
      continue
    }

    const list = groups.get(date)
    if (list) {
      list.push(task)
    } else {
      groups.set(date, [task])
    }
  }

  return [...groups.entries()].toSorted(([a], [b]) => a.localeCompare(b))
}

export function formatTaskDay(date: string, language: string) {
  return new Intl.DateTimeFormat(language, {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`))
}

export function minutesToHours(minutes: number) {
  return minutes / 60
}

export function hoursToMinutes(hours: number) {
  return Math.round(hours * 60)
}

export function formatHours(minutes: number, language: string) {
  return new Intl.NumberFormat(language, {
    maximumFractionDigits: 1,
  }).format(minutesToHours(minutes))
}

export function parseHours(text: string) {
  const trimmed = text.trim().replace(",", ".")
  if (!trimmed) {
    return null
  }

  const value = Number(trimmed)
  if (!Number.isFinite(value) || value < 0) {
    return undefined
  }

  if (value === 0) {
    return null
  }

  return hoursToMinutes(value)
}

export function taskProgress(tasks: Task[]) {
  let done = 0
  let doneMinutes = 0
  let totalMinutes = 0

  for (const task of tasks) {
    const minutes = task.storyMinutes ?? 0
    totalMinutes += minutes
    if (task.completedAt) {
      done += 1
      doneMinutes += minutes
    }
  }

  return {
    done,
    total: tasks.length,
    doneMinutes,
    totalMinutes,
    percent: tasks.length === 0 ? 0 : Math.round((done / tasks.length) * 100),
  }
}

export function openTasks(tasks: Task[]) {
  return tasks.filter((task) => !task.completedAt)
}
