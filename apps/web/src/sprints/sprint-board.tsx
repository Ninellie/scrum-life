import { useMemo } from "react"
import { ClipboardListIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import type { Sprint } from "@/sprints/use-sprints"
import { TaskCard } from "@/tasks/task-card"
import { filterByScope, sortTasks, TASK_STATUSES, type TaskScope } from "@/tasks/task-utils"
import type { useTaskCompletion } from "@/tasks/use-task-completion"
import { useTaskReferences } from "@/tasks/use-task-references"
import { useTaskList, type Task, type TaskStatus } from "@/tasks/use-tasks"

type SprintBoardProps = {
  sprint: Sprint
  scope: TaskScope
  selectedId: string | null
  completion: ReturnType<typeof useTaskCompletion>
  onOpen: (id: string) => void
  onPlan: () => void
}

/** Tasks of the sprint in three columns: not started, started (has events) and done. */
export function SprintBoard({
  sprint,
  scope,
  selectedId,
  completion,
  onOpen,
  onPlan,
}: SprintBoardProps) {
  const { t } = useTranslation()
  const references = useTaskReferences()
  const { data, isPending, isError } = useTaskList({ from: sprint.startDate, to: sprint.endDate })
  const { columnOf, isCelebrating, toggle, transitionNameOf } = completion

  const columns = useMemo(() => {
    const result: Record<TaskStatus, Task[]> = { notStarted: [], started: [], done: [] }
    const visible = filterByScope(data ?? [], scope)
    for (const task of sortTasks(visible, references.projects, references.milestones)) {
      result[columnOf(task)].push(task)
    }
    result.done.sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""))
    return result
  }, [data, scope, references, columnOf])

  if (isError) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{t("common.error")}</AlertDescription>
      </Alert>
    )
  }

  if (!isPending && data.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <ClipboardListIcon />
          </EmptyMedia>
          <EmptyTitle>{t("tasks.emptySprintTitle")}</EmptyTitle>
          <EmptyDescription>{t("tasks.emptySprintDescription")}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button onClick={onPlan}>{t("sprints.planning.start")}</Button>
        </EmptyContent>
      </Empty>
    )
  }

  return (
    <div className="grid items-start gap-x-4 gap-y-6 @2xl:grid-cols-3">
      {TASK_STATUSES.map((status) => {
        const tasks = columns[status]

        return (
          <section
            key={status}
            aria-label={t(`tasks.status.${status}`)}
            className="flex min-w-0 flex-col gap-2"
          >
            <h2 className="flex h-6 items-center gap-2 text-sm font-medium">
              {t(`tasks.status.${status}`)}
              <span className="font-normal text-muted-foreground tabular-nums">{tasks.length}</span>
            </h2>
            {isPending ? (
              <>
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </>
            ) : null}
            {!isPending && tasks.length === 0 ? (
              <p className="rounded-lg border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">
                {t(`tasks.emptyColumn.${status}`)}
              </p>
            ) : null}
            {tasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                references={references}
                selected={task.id === selectedId}
                celebrating={isCelebrating(task)}
                impliedDate={sprint.endDate}
                transitionName={transitionNameOf(task)}
                onOpen={onOpen}
                onToggle={toggle}
              />
            ))}
          </section>
        )
      })}
    </div>
  )
}
