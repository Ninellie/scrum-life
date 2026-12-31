import { useState, type ReactNode } from "react"
import { ArrowLeftIcon, ArrowRightIcon, PlusIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { PlannedBudgetInput } from "@/sprints/planned-budget-input"
import { addDays } from "@/sprints/sprint-utils"
import { useSprintMetrics, type Sprint } from "@/sprints/use-sprints"
import { TaskCard } from "@/tasks/task-card"
import {
  filterByScope,
  formatHours,
  sortTasks,
  sumStoryMinutes,
  type TaskScope,
} from "@/tasks/task-utils"
import { useAddTask } from "@/tasks/use-add-task"
import type { useTaskCompletion } from "@/tasks/use-task-completion"
import { useTaskReferences } from "@/tasks/use-task-references"
import { useTaskList, useUpdateTask, type Task, type TaskQuery } from "@/tasks/use-tasks"

const SOURCES = ["backlog", "past", "future"] as const

type Source = (typeof SOURCES)[number]

function sourceQuery(source: Source, sprint: Sprint): TaskQuery {
  if (source === "backlog") {
    return { backlog: true, completed: false }
  }

  return source === "past"
    ? { to: addDays(sprint.startDate!, -1), completed: false }
    : { from: addDays(sprint.endDate!, 1), completed: false }
}

/** How much is planned next to what the previous and the average sprint managed. */
function PlanSummary({ sprint, tasks }: { sprint: Sprint; tasks: Task[] }) {
  const { i18n, t } = useTranslation()
  const { data } = useSprintMetrics(sprint.id!)
  const number = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 })
  const estimate = sumStoryMinutes(tasks)

  function doneOf(metrics: { totalTasks?: number | null; doneTasks?: number | null } | null) {
    return metrics?.totalTasks
      ? t("sprints.planning.doneOf", {
          done: number.format(metrics.doneTasks ?? 0),
          total: number.format(metrics.totalTasks),
        })
      : "—"
  }

  const facts: { label: string; value: ReactNode }[] = [
    { label: t("sprints.planning.tasks"), value: tasks.length },
    {
      label: t("sprints.planning.estimate"),
      value:
        estimate > 0 ? t("tasks.hours", { hours: formatHours(estimate, i18n.language) }) : "—",
    },
    { label: t("sprints.planning.previous"), value: doneOf(data?.previous ?? null) },
    { label: t("sprints.planning.average"), value: doneOf(data?.average ?? null) },
    { label: t("sprints.plannedBudget"), value: <PlannedBudgetInput sprint={sprint} /> },
  ]

  return (
    <dl className="flex flex-wrap items-center gap-x-8 gap-y-2 text-sm">
      {facts.map(({ label, value }) => (
        <div key={label} className="flex items-center gap-2">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="font-medium tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function AddTaskButton({
  label,
  isPending,
  onClick,
}: {
  label: string
  isPending: boolean
  onClick: () => void
}) {
  return (
    <Button
      size="icon"
      className="ml-auto size-[30px] bg-chart-2 text-background hover:bg-chart-2/80"
      aria-label={label}
      disabled={isPending}
      onClick={onClick}
    >
      <PlusIcon />
    </Button>
  )
}

function TaskColumn({
  label,
  header,
  isPending,
  isError,
  emptyText,
  children,
}: {
  label: string
  header: ReactNode
  isPending: boolean
  isError: boolean
  emptyText: string | null
  children: ReactNode
}) {
  const { t } = useTranslation()

  return (
    <section aria-label={label} className="flex min-w-0 flex-col gap-2">
      <div className="flex min-h-8 flex-wrap items-center gap-2">{header}</div>
      {isError ? (
        <Alert variant="destructive">
          <AlertDescription>{t("common.error")}</AlertDescription>
        </Alert>
      ) : null}
      {isPending ? (
        <>
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </>
      ) : null}
      {!isPending && !isError && emptyText ? (
        <p className="rounded-lg border border-dashed px-3 py-6 text-center text-sm text-muted-foreground">
          {emptyText}
        </p>
      ) : null}
      {children}
    </section>
  )
}

type SprintPlanningProps = {
  sprint: Sprint
  scope: TaskScope
  selectedId: string | null
  completion: ReturnType<typeof useTaskCompletion>
  onOpen: (id: string) => void
  onCreated: (id: string) => void
}

/** Planning mode: tasks to choose from on the left, the sprint on the right, one click moves a task. */
export function SprintPlanning({
  sprint,
  scope,
  selectedId,
  completion,
  onOpen,
  onCreated,
}: SprintPlanningProps) {
  const { t } = useTranslation()
  const references = useTaskReferences()
  const update = useUpdateTask()
  const addTask = useAddTask(scope, onCreated)
  const [source, setSource] = useState<Source>("backlog")
  const pool = useTaskList(sourceQuery(source, sprint))
  const planned = useTaskList({ from: sprint.startDate, to: sprint.endDate })

  const arrange = (tasks: Task[] | undefined) =>
    sortTasks(filterByScope(tasks ?? [], scope), references.projects, references.milestones)
  const poolTasks = arrange(pool.data)
  const sprintTasks = arrange(planned.data)

  function plan(task: Task, deadlineDate: string | null) {
    update.mutate({ task, patch: { deadlineDate } })
  }

  return (
    <div className="flex flex-col gap-4">
      <PlanSummary sprint={sprint} tasks={planned.data ?? []} />
      <div className="grid items-start gap-x-6 gap-y-8 @3xl:grid-cols-2">
        <TaskColumn
          label={t(`sprints.planning.source.${source}`)}
          isPending={pool.isPending}
          isError={pool.isError}
          emptyText={poolTasks.length === 0 ? t(`sprints.planning.empty.${source}`) : null}
          header={
            <>
              <ToggleGroup
                type="single"
                variant="toolbar"
                size="sm"
                spacing={1}
                value={source}
                aria-label={t("sprints.planning.from")}
                onValueChange={(value) => {
                  if (value) {
                    setSource(value as Source)
                  }
                }}
              >
                {SOURCES.map((item) => (
                  <ToggleGroupItem key={item} value={item}>
                    {t(`sprints.planning.source.${item}`)}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              <span className="text-sm text-muted-foreground tabular-nums">{poolTasks.length}</span>
              {source === "past" && poolTasks.length > 1 ? (
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => {
                    for (const task of poolTasks) {
                      plan(task, sprint.endDate!)
                    }
                  }}
                >
                  {t("sprints.planning.takeAll")}
                  <ArrowRightIcon data-icon="inline-end" />
                </Button>
              ) : null}
              {source === "backlog" ? (
                <AddTaskButton
                  label={t("tasks.addToBacklog")}
                  isPending={addTask.isPending}
                  onClick={() => addTask.add(null)}
                />
              ) : null}
            </>
          }
        >
          {poolTasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              references={references}
              selected={task.id === selectedId}
              celebrating={completion.isCelebrating(task)}
              onOpen={onOpen}
              onToggle={completion.toggle}
              action={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("sprints.planning.take")}
                  onClick={() => plan(task, sprint.endDate!)}
                >
                  <ArrowRightIcon />
                </Button>
              }
            />
          ))}
        </TaskColumn>
        <TaskColumn
          label={t("tasks.sprint")}
          isPending={planned.isPending}
          isError={planned.isError}
          emptyText={sprintTasks.length === 0 ? t("sprints.planning.empty.sprint") : null}
          header={
            <>
              <h2 className="flex items-center gap-2 text-sm font-medium">
                {t("sprints.planning.inSprint")}
                <span className="font-normal text-muted-foreground tabular-nums">
                  {sprintTasks.length}
                </span>
              </h2>
              <AddTaskButton
                label={t("tasks.addToSprint")}
                isPending={addTask.isPending}
                onClick={() => addTask.add(sprint.endDate!)}
              />
            </>
          }
        >
          {sprintTasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              references={references}
              selected={task.id === selectedId}
              celebrating={completion.isCelebrating(task)}
              impliedDate={sprint.endDate}
              onOpen={onOpen}
              onToggle={completion.toggle}
              action={
                task.completedAt ? null : (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t("tasks.toBacklog")}
                    onClick={() => plan(task, null)}
                  >
                    <ArrowLeftIcon />
                  </Button>
                )
              }
            />
          ))}
        </TaskColumn>
      </div>
    </div>
  )
}
