import { useTranslation } from "react-i18next"

import { MultiSelectFilter } from "@/budget/multi-select-filter"
import { projectColor, type TaskScope } from "@/tasks/task-utils"
import { useMilestones, useProjects } from "@/tasks/use-tasks"

type TaskScopeFilterProps = {
  scope: TaskScope
  onChange: (scope: TaskScope) => void
}

/** Project filter and a milestone filter that only offers milestones of the picked projects. */
export function TaskScopeFilter({ scope, onChange }: TaskScopeFilterProps) {
  const { t } = useTranslation()
  const { data: projects = [] } = useProjects()
  const { data: milestones = [] } = useMilestones()
  const projectById = new Map(projects.map((project) => [project.id!, project]))
  const picked = new Set(scope.projectIds)

  const milestoneOptions = milestones
    .filter((milestone) => picked.size === 0 || picked.has(milestone.projectId!))
    .map((milestone) => {
      const project = projectById.get(milestone.projectId!)
      const name = milestone.name || t("tasks.untitledMilestone")
      return {
        id: milestone.id!,
        name: picked.size === 1 ? name : `${project?.name ?? ""} · ${name}`,
        color: projectColor(project),
      }
    })

  function changeProjects(projectIds: string[]) {
    const next = new Set(projectIds)
    onChange({
      projectIds,
      milestoneIds:
        next.size === 0
          ? scope.milestoneIds
          : scope.milestoneIds.filter((id) =>
              milestones.some((item) => item.id === id && next.has(item.projectId!))
            ),
    })
  }

  return (
    <>
      <MultiSelectFilter
        label={t("tasks.projects")}
        options={projects.map((project) => ({
          id: project.id!,
          name: project.name!,
          color: projectColor(project),
        }))}
        selected={scope.projectIds}
        onChange={changeProjects}
      />
      <MultiSelectFilter
        label={t("tasks.milestones")}
        options={milestoneOptions}
        selected={scope.milestoneIds}
        onChange={(milestoneIds) => onChange({ ...scope, milestoneIds })}
      />
    </>
  )
}
