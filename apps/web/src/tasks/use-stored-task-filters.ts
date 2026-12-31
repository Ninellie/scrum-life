import { useMemo, useState } from "react"

import { TASK_STATUSES } from "@/tasks/task-utils"
import { useMilestones, useProjects, type TaskFilters } from "@/tasks/use-tasks"

const STORAGE_KEY = "tasks:filters:v1"

function toStrings(value: unknown) {
  return Array.isArray(value) ? value.filter((item) => typeof item === "string") : []
}

function readFilters(): TaskFilters {
  let stored: Partial<Record<keyof TaskFilters, unknown>> = {}
  try {
    stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") ?? {}
  } catch {
    // Storage can be unavailable or contain something unreadable.
  }

  const statuses = toStrings(stored.statuses)
  return {
    projectIds: toStrings(stored.projectIds),
    milestoneIds: toStrings(stored.milestoneIds),
    statuses: TASK_STATUSES.filter((status) => statuses.includes(status)),
    backlog: stored.backlog === true,
  }
}

/** Filters of the task page, remembered in the browser. Deleted projects and milestones drop out. */
export function useStoredTaskFilters() {
  const [stored, setStored] = useState(readFilters)
  const { data: projects } = useProjects()
  const { data: milestones } = useMilestones()

  const filters = useMemo<TaskFilters>(
    () => ({
      ...stored,
      projectIds: projects
        ? stored.projectIds.filter((id) => projects.some((project) => project.id === id))
        : stored.projectIds,
      milestoneIds: milestones
        ? stored.milestoneIds.filter((id) => milestones.some((milestone) => milestone.id === id))
        : stored.milestoneIds,
    }),
    [stored, projects, milestones]
  )

  function change(patch: Partial<TaskFilters>) {
    const next = { ...filters, ...patch }
    setStored(next)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // Storage can be unavailable in private mode or when disabled.
    }
  }

  return { filters, change }
}
