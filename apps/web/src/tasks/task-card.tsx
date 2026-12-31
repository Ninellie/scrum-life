import type { CSSProperties, ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { cn } from "@/lib/utils"
import { TaskDoneButton } from "@/tasks/task-done-button"
import { TaskDate, TaskTime } from "@/tasks/task-meta"
import { projectColor, projectTint } from "@/tasks/task-utils"
import type { TaskReferences } from "@/tasks/use-task-references"
import type { Task } from "@/tasks/use-tasks"

type TaskCardProps = {
  task: Task
  references: TaskReferences
  selected: boolean
  /** Plays the "done" effect. */
  celebrating: boolean
  /** Hides the date when it says nothing new, e.g. the last day of the shown sprint. */
  impliedDate?: string
  /** Lets the browser animate the card from one column to another. */
  transitionName?: string
  action?: ReactNode
  onOpen: (id: string) => void
  onToggle: (task: Task) => void
}

export function TaskCard({
  task,
  references,
  selected,
  celebrating,
  impliedDate,
  transitionName,
  action,
  onOpen,
  onToggle,
}: TaskCardProps) {
  const { t } = useTranslation()
  const project = references.projects.get(task.projectId!)
  const milestone = task.milestoneId ? references.milestones.get(task.milestoneId) : undefined
  const color = projectColor(project)
  const done = Boolean(task.completedAt)

  return (
    <article
      data-done={done}
      className={cn(
        "task-card @container flex items-center gap-2 rounded-lg border-l-[3px] py-2 pr-2 pl-2.5 transition-[background-color,box-shadow] duration-200",
        celebrating && "task-celebrate",
        selected ? "ring-2 ring-primary" : "hover:ring-1 hover:ring-foreground/15"
      )}
      style={
        {
          borderLeftColor: color,
          backgroundColor: projectTint(color, done ? 8 : 18),
          viewTransitionName: transitionName,
        } as CSSProperties
      }
    >
      <button
        type="button"
        aria-pressed={selected}
        className="flex min-w-0 flex-1 flex-col gap-1 rounded-sm text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/30"
        onClick={() => onOpen(task.id!)}
      >
        <span className="text-sm leading-snug break-words">
          <span className="task-name">{task.name || t("tasks.untitled")}</span>
        </span>
        <span className="flex max-w-full flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
          <span className="max-w-full truncate">
            {milestone
              ? `${project?.name ?? ""} · ${milestone.name || t("tasks.untitledMilestone")}`
              : project?.name}
          </span>
          {task.deadlineDate === impliedDate ? null : <TaskDate task={task} />}
          <TaskTime task={task} />
        </span>
      </button>
      <TaskDoneButton
        done={done}
        color={color}
        labelClassName="hidden @[17rem]:inline"
        onToggle={() => onToggle(task)}
      />
      {action}
    </article>
  )
}
