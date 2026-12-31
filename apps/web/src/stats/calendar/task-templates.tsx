import { useEffect, useMemo, useState, type PointerEvent } from "react"
import { ChevronRightIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { MultiSelectFilter } from "@/budget/multi-select-filter"
import { cn } from "@/lib/utils"
import { useSprintList } from "@/sprints/use-sprints"
import { TaskDoneButton } from "@/tasks/task-done-button"
import { TaskTime } from "@/tasks/task-meta"
import { groupByProject, projectColor, projectTint, sortTasks } from "@/tasks/task-utils"
import { useTaskCompletion } from "@/tasks/use-task-completion"
import { useTaskReferences } from "@/tasks/use-task-references"
import { useTaskList, type Task } from "@/tasks/use-tasks"

// Kept while the app is open, so the list looks the same after visiting another page.
let rememberedCollapsed: ReadonlySet<string> = new Set()
let rememberedProjects: string[] = []

/**
 * Tasks are planned for a sprint, so the shown days are widened to the sprints they belong to:
 * otherwise a task due on the last day would be missing in the first week.
 */
function useSprintPeriod(firstDay: string, lastDay: string) {
  const { data } = useSprintList()

  return useMemo(() => {
    let from = firstDay
    let to = lastDay
    for (const sprint of data?.pages.flatMap((page) => page.items ?? []) ?? []) {
      if (sprint.startDate! <= lastDay && sprint.endDate! >= firstDay) {
        from = sprint.startDate! < from ? sprint.startDate! : from
        to = sprint.endDate! > to ? sprint.endDate! : to
      }
    }

    return { from, to, completed: false }
  }, [data, firstDay, lastDay])
}

type TaskTemplatesProps = {
  firstDay: string
  lastDay: string
  onTaskPointerDown: (event: PointerEvent<HTMLElement>, task: Task) => void
}

/** Open tasks of the shown period, grouped by project. A card dragged onto the grid becomes an event. */
export function TaskTemplates({ firstDay, lastDay, onTaskPointerDown }: TaskTemplatesProps) {
  const { t } = useTranslation()
  const references = useTaskReferences()
  const tasks = useTaskList(useSprintPeriod(firstDay, lastDay))
  const completion = useTaskCompletion({ moves: false })
  const [collapsed, setCollapsed] = useState(rememberedCollapsed)
  const [projectIds, setProjectIds] = useState(rememberedProjects)

  useEffect(() => {
    rememberedCollapsed = collapsed
    rememberedProjects = projectIds
  }, [collapsed, projectIds])

  const groups = useMemo(
    () =>
      [...groupByProject(sortTasks(tasks.data ?? [], references.projects, references.milestones))]
        .map(([id, items]) => ({ id, items, project: references.projects.get(id) }))
        .toSorted((a, b) => (a.project?.name ?? "").localeCompare(b.project?.name ?? "")),
    [tasks.data, references]
  )
  const shown = projectIds.length > 0 ? groups.filter(({ id }) => projectIds.includes(id)) : groups

  function toggle(id: string) {
    const next = new Set(collapsed)
    if (!next.delete(id)) {
      next.add(id)
    }
    setCollapsed(next)
  }

  return (
    <section className="flex flex-col gap-2" aria-label={t("tasks.plannedTasks")}>
      <div className="flex min-h-8 items-center justify-between gap-2">
        <h2 className="text-sm font-medium">{t("tasks.plannedTasks")}</h2>
        {groups.length > 1 || projectIds.length > 0 ? (
          <MultiSelectFilter
            label={t("tasks.projects")}
            options={[...references.projects.values()].map((project) => ({
              id: project.id!,
              name: project.name!,
              color: projectColor(project),
            }))}
            selected={projectIds}
            onChange={setProjectIds}
          />
        ) : null}
      </div>
      {tasks.isSuccess && shown.length === 0 ? (
        <p className="text-xs text-muted-foreground">{t("tasks.noPlannedTasks")}</p>
      ) : null}
      {tasks.isError ? <p className="text-xs text-destructive">{t("common.error")}</p> : null}
      {shown.map(({ id, items, project }) => {
        const color = projectColor(project)
        const expanded = !collapsed.has(id)

        return (
          <div key={id} className="flex flex-col gap-1">
            <button
              type="button"
              aria-expanded={expanded}
              className="flex h-6 items-center gap-1.5 rounded-md text-left text-xs font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/30"
              onClick={() => toggle(id)}
            >
              <ChevronRightIcon
                className={cn(
                  "size-3 shrink-0 text-muted-foreground transition-transform",
                  expanded && "rotate-90"
                )}
              />
              <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
              <span className="min-w-0 flex-1 truncate">{project?.name}</span>
              <span className="pr-1 text-muted-foreground tabular-nums">{items.length}</span>
            </button>
            {expanded ? (
              <ul className="flex flex-col gap-1">
                {items.map((task) => (
                  <li
                    key={task.id}
                    data-done={Boolean(task.completedAt)}
                    className={cn(
                      "task-card flex cursor-grab items-center gap-1.5 rounded-md border-l-[3px] py-1.5 pr-1.5 pl-2 text-xs select-none hover:ring-1 hover:ring-foreground/15",
                      completion.isCelebrating(task) && "task-celebrate"
                    )}
                    style={{ borderLeftColor: color, backgroundColor: projectTint(color, 22) }}
                    onPointerDown={(event) => onTaskPointerDown(event, task)}
                  >
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="line-clamp-3 leading-snug font-medium break-words">
                        <span className="task-name">{task.name || t("tasks.untitled")}</span>
                      </span>
                      <span className="text-muted-foreground empty:hidden">
                        <TaskTime task={task} />
                      </span>
                    </div>
                    <TaskDoneButton
                      done={Boolean(task.completedAt)}
                      color={color}
                      labelClassName="hidden"
                      onToggle={() => completion.toggle(task)}
                    />
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        )
      })}
    </section>
  )
}
