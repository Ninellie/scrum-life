import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { nextPaletteColor } from "@/lib/category-colors"
import { readLastProjectId } from "@/tasks/last-project-storage"
import type { TaskScope } from "@/tasks/task-utils"
import { useCreateProject, useCreateTask, useMilestones, useProjects } from "@/tasks/use-tasks"

/**
 * Creates an empty task at once. It goes to the filtered project and milestone if there is exactly one,
 * otherwise to the last used project; the very first task brings a project with it.
 */
export function useAddTask(scope: TaskScope, onCreated: (id: string) => void) {
  const { t } = useTranslation()
  const { data: projects } = useProjects()
  const { data: milestones } = useMilestones()
  const createProject = useCreateProject()
  const createTask = useCreateTask()

  async function add(deadlineDate: string | null) {
    const milestone =
      scope.milestoneIds.length === 1
        ? milestones?.find((item) => item.id === scope.milestoneIds[0])
        : undefined
    const preferredId =
      milestone?.projectId ??
      (scope.projectIds.length > 0 ? scope.projectIds[0] : readLastProjectId())
    const project = projects?.find((item) => item.id === preferredId) ?? projects?.[0]

    try {
      const projectId =
        project?.id ??
        (
          await createProject.mutateAsync(
            {
              name: t("tasks.defaultProject"),
              color: nextPaletteColor(0),
              description: null,
              categoryId: null,
            },
            { onError: (error) => toast.error(error.message) }
          )
        ).id!
      const created = await createTask.mutateAsync({
        projectId,
        milestoneId: milestone?.id ?? null,
        name: null,
        description: null,
        categoryId: null,
        storyMinutes: null,
        deadlineDate,
        completedAt: null,
      })
      onCreated(created.id!)
    } catch {
      // Both requests report their errors themselves.
    }
  }

  return {
    add: (deadlineDate: string | null) => void add(deadlineDate),
    isPending: !projects || createProject.isPending || createTask.isPending,
  }
}
