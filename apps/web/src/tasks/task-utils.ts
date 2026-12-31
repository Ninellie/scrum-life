import { NEUTRAL_COLOR } from "@/lib/category-colors"
import type { Milestone, Project, Task, TaskStatus } from "@/tasks/use-tasks"

export const TASK_STATUSES: TaskStatus[] = ["notStarted", "started", "done"]

/** Projects and milestones the visible tasks are narrowed to; empty lists mean no restriction. */
export type TaskScope = { projectIds: string[]; milestoneIds: string[] }

export const EMPTY_SCOPE: TaskScope = { projectIds: [], milestoneIds: [] }

export function taskStatus(task: Task): TaskStatus {
  if (task.completedAt) {
    return "done"
  }

  return (task.eventCount ?? 0) > 0 ? "started" : "notStarted"
}

export function filterByScope(tasks: Task[], scope: TaskScope) {
  if (scope.projectIds.length === 0 && scope.milestoneIds.length === 0) {
    return tasks
  }

  const projects = new Set(scope.projectIds)
  const milestones = new Set(scope.milestoneIds)
  return tasks.filter(
    (task) =>
      (projects.size === 0 || projects.has(task.projectId!)) &&
      (milestones.size === 0 || (task.milestoneId != null && milestones.has(task.milestoneId)))
  )
}

/** Soonest date first, then by project, milestone and name. Tasks without a date come last. */
export function sortTasks(
  tasks: Task[],
  projects: Map<string, Project>,
  milestones: Map<string, Milestone>
) {
  const projectName = (task: Task) => projects.get(task.projectId!)?.name ?? ""
  const milestoneOrder = (task: Task) =>
    task.milestoneId ? (milestones.get(task.milestoneId)?.order ?? 0) : Number.MAX_SAFE_INTEGER

  return tasks.toSorted(
    (a, b) =>
      (a.deadlineDate ?? "9999").localeCompare(b.deadlineDate ?? "9999") ||
      projectName(a).localeCompare(projectName(b)) ||
      milestoneOrder(a) - milestoneOrder(b) ||
      (a.name ?? "").localeCompare(b.name ?? "")
  )
}

export function groupByProject(tasks: Task[]) {
  const groups = new Map<string, Task[]>()
  for (const task of tasks) {
    const group = groups.get(task.projectId!)
    if (group) {
      group.push(task)
    } else {
      groups.set(task.projectId!, [task])
    }
  }

  return groups
}

export function projectColor(project: Project | undefined) {
  return project?.color ?? NEUTRAL_COLOR
}

/** Tinted surface in the color of the project, the same look as events in the calendar. */
export function projectTint(color: string, strength: number) {
  return `color-mix(in oklab, ${color} ${strength}%, var(--card))`
}

export function sumStoryMinutes(tasks: Task[]) {
  return tasks.reduce((total, task) => total + (task.storyMinutes ?? 0), 0)
}

export function formatHours(minutes: number, language: string) {
  return new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(minutes / 60)
}

/** Text for the estimate field; the exact value, so that saving it again changes nothing. */
export function hoursInputValue(minutes: number | null | undefined, language: string) {
  return minutes == null
    ? ""
    : new Intl.NumberFormat(language, { maximumFractionDigits: 4, useGrouping: false }).format(
        minutes / 60
      )
}

/** Minutes for "1,5" hours, null for an empty text or zero, undefined if the text is not a number. */
export function parseHours(text: string) {
  const trimmed = text.trim().replace(",", ".")
  if (!trimmed) {
    return null
  }

  const value = Number(trimmed)
  if (!Number.isFinite(value) || value < 0) {
    return undefined
  }

  return Math.round(value * 60) || null
}
