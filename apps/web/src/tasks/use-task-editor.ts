import { useState } from "react"
import { useTranslation } from "react-i18next"

import { writeLastProjectId } from "@/tasks/last-project-storage"
import { parseHours } from "@/tasks/task-utils"
import { useTaskReferences } from "@/tasks/use-task-references"
import { useUpdateTask, type Task, type TaskPatch } from "@/tasks/use-tasks"

/** Field edits shared by the table row and the side panel. */
export function useTaskEditor(task: Task) {
  const { t } = useTranslation()
  const { projects } = useTaskReferences()
  const { mutate } = useUpdateTask()
  const [invalidEstimate, setInvalidEstimate] = useState(false)

  function save(patch: TaskPatch) {
    mutate({ task, patch })
  }

  function changeProject(projectId: string) {
    writeLastProjectId(projectId)
    if (projectId === task.projectId) {
      return
    }

    // A category that came from the old project follows the task into the new one.
    const oldCategoryId = projects.get(task.projectId!)?.categoryId ?? null
    const inherited = (task.categoryId ?? null) === oldCategoryId
    save({
      projectId,
      milestoneId: null,
      ...(inherited ? { categoryId: projects.get(projectId)?.categoryId ?? null } : null),
    })
  }

  /** Throws for a text that is not a number, so the field keeps it for correction. */
  function changeEstimate(text: string) {
    const storyMinutes = parseHours(text)
    setInvalidEstimate(storyMinutes === undefined)
    if (storyMinutes === undefined) {
      throw new Error(t("tasks.invalidEstimate"))
    }

    save({ storyMinutes })
  }

  return { save, changeProject, changeEstimate, invalidEstimate }
}
