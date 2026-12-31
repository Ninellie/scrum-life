import { useCallback, useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { flushSync } from "react-dom"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { UNDO_TOAST_MS } from "@/lib/undo-toast"
import { taskStatus } from "@/tasks/task-utils"
import {
  COMPLETION_MS,
  findCachedTask,
  useUpdateTask,
  type Task,
  type TaskStatus,
} from "@/tasks/use-tasks"

function canAnimateMove() {
  return (
    "startViewTransition" in document &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  )
}

/**
 * Completes and reopens tasks. A completed task plays its effect right away and, with `moves`, flies to
 * the column of finished tasks at the same time. Further presses are ignored until the effect is over,
 * so a double click does not reopen the task.
 */
export function useTaskCompletion({ moves }: { moves: boolean }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { mutate } = useUpdateTask()
  const busyRef = useRef(new Set<string>())
  /** Column in which each celebrating task is shown. */
  const [columns, setColumns] = useState<ReadonlyMap<string, TaskStatus>>(new Map())

  const show = useCallback((id: string, column: TaskStatus | null) => {
    setColumns((current) => {
      const next = new Map(current)
      if (column) {
        next.set(id, column)
      } else {
        next.delete(id)
      }
      return next
    })
  }, [])

  const reopen = useCallback(
    (task: Task) => {
      show(task.id!, null)
      mutate({
        task: findCachedTask(queryClient, task.id!) ?? task,
        patch: { completedAt: null },
      })
    },
    [mutate, queryClient, show]
  )

  const toggle = useCallback(
    (task: Task) => {
      const id = task.id!
      if (busyRef.current.has(id)) {
        return
      }

      if (task.completedAt) {
        reopen(task)
        return
      }

      const completedAt = new Date().toISOString()
      busyRef.current.add(id)
      mutate({ task, patch: { completedAt } })

      if (moves && canAnimateMove()) {
        show(id, taskStatus(task))
        const transition = document.startViewTransition(() => flushSync(() => show(id, "done")))
        // A transition replaced by the next one rejects; the task has moved anyway.
        transition.ready.catch(() => undefined)
      } else {
        show(id, "done")
      }

      setTimeout(() => {
        busyRef.current.delete(id)
        show(id, null)
      }, COMPLETION_MS)

      toast(t("tasks.completed"), {
        duration: UNDO_TOAST_MS,
        action: {
          label: t("budget.toast.undo"),
          onClick: () => reopen({ ...task, completedAt }),
        },
      })
    },
    [moves, mutate, reopen, show, t]
  )

  const columnOf = useCallback(
    (task: Task) => columns.get(task.id!) ?? taskStatus(task),
    [columns]
  )
  const isCelebrating = useCallback((task: Task) => columns.has(task.id!), [columns])
  const transitionNameOf = useCallback(
    (task: Task) => (columns.has(task.id!) ? `task-${task.id}` : undefined),
    [columns]
  )

  return { toggle, columnOf, isCelebrating, transitionNameOf }
}
