import { useMemo } from "react"

import { useMilestones, useProjects, type Milestone, type Project } from "@/tasks/use-tasks"

export type TaskReferences = {
  projects: Map<string, Project>
  milestones: Map<string, Milestone>
}

/** Projects and milestones by id. */
export function useTaskReferences(): TaskReferences {
  const { data: projects } = useProjects()
  const { data: milestones } = useMilestones()

  return useMemo(
    () => ({
      projects: new Map((projects ?? []).map((project) => [project.id!, project])),
      milestones: new Map((milestones ?? []).map((milestone) => [milestone.id!, milestone])),
    }),
    [projects, milestones]
  )
}
