import { useRef } from "react"
import { PanelRightOpenIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { CommitInput } from "@/budget/cell-input"
import { RowsSentinel } from "@/budget/transactions-table"
import { DatePicker } from "@/components/date-picker"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"
import { StatCategoryPicker } from "@/stats/stat-category-picker"
import { useStatFormat } from "@/stats/stat-format"
import { MilestonePicker } from "@/tasks/milestone-picker"
import { ProjectPicker } from "@/tasks/project-picker"
import { TaskDoneButton } from "@/tasks/task-done-button"
import { hoursInputValue, projectColor, taskStatus } from "@/tasks/task-utils"
import type { useTaskCompletion } from "@/tasks/use-task-completion"
import { useTaskEditor } from "@/tasks/use-task-editor"
import { useTaskReferences, type TaskReferences } from "@/tasks/use-task-references"
import type { Task } from "@/tasks/use-tasks"

const HEAD = "sticky top-0 z-10 h-8 border-b bg-card px-2 text-xs font-medium text-muted-foreground"
const COLUMNS = [
  "w-28",
  "min-w-72",
  "w-44",
  "w-44",
  "w-44",
  "w-32",
  "w-28",
  "w-28",
  "w-28",
  "w-12",
] as const

type RowProps = {
  task: Task
  references: TaskReferences
  selected: boolean
  completion: ReturnType<typeof useTaskCompletion>
  onOpen: (id: string) => void
}

function TaskRow({ task, references, selected, completion, onOpen }: RowProps) {
  const { i18n, t } = useTranslation()
  const format = useStatFormat()
  const { save, changeProject, changeEstimate, invalidEstimate } = useTaskEditor(task)
  const done = Boolean(task.completedAt)

  return (
    <TableRow
      className={cn(
        "h-10",
        selected && "bg-muted",
        completion.isCelebrating(task) && "task-celebrate"
      )}
    >
      <TableCell className="px-1.5 py-0.5">
        <TaskDoneButton
          done={done}
          color={projectColor(references.projects.get(task.projectId!))}
          onToggle={() => completion.toggle(task)}
        />
      </TableCell>
      <TableCell className="p-0.5">
        <CommitInput
          maxLength={200}
          placeholder={t("tasks.untitled")}
          aria-label={t("tasks.name")}
          className={cn(done && "text-muted-foreground line-through")}
          value={task.name ?? ""}
          onCommit={(name) => save({ name: name.trim() || null })}
        />
      </TableCell>
      <TableCell className="p-0.5">
        <ProjectPicker
          variant="ghost"
          size="xs"
          value={task.projectId ?? null}
          onChange={changeProject}
        />
      </TableCell>
      <TableCell className="p-0.5">
        <MilestonePicker
          variant="ghost"
          size="xs"
          projectId={task.projectId!}
          value={task.milestoneId ?? null}
          onChange={(milestoneId) => save({ milestoneId })}
        />
      </TableCell>
      <TableCell className="p-0.5">
        <StatCategoryPicker
          variant="ghost"
          size="xs"
          value={task.categoryId ?? null}
          onChange={(categoryId) => save({ categoryId })}
        />
      </TableCell>
      <TableCell className="p-0.5">
        <DatePicker
          hideIcon
          variant="ghost"
          size="xs"
          value={task.deadlineDate ?? null}
          placeholder={t("tasks.noDate")}
          clearLabel={t("tasks.toBacklog")}
          aria-label={t("tasks.plannedDate")}
          onChange={(deadlineDate) => save({ deadlineDate })}
          onClear={() => save({ deadlineDate: null })}
        />
      </TableCell>
      <TableCell className="p-0.5">
        <CommitInput
          inputMode="decimal"
          autoComplete="off"
          placeholder="—"
          aria-label={t("tasks.estimate")}
          aria-invalid={invalidEstimate}
          className="tabular-nums"
          value={hoursInputValue(task.storyMinutes, i18n.language)}
          onCommit={changeEstimate}
        />
      </TableCell>
      <TableCell className="px-2 py-0.5 text-sm text-muted-foreground tabular-nums">
        {task.eventMinutes ? format.duration(task.eventMinutes) : "—"}
      </TableCell>
      <TableCell className="px-2 py-0.5 text-sm text-muted-foreground">
        {t(`tasks.status.${taskStatus(task)}`)}
      </TableCell>
      <TableCell className="p-0.5">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("tasks.open")}
          aria-pressed={selected}
          onClick={() => onOpen(task.id!)}
        >
          <PanelRightOpenIcon />
        </Button>
      </TableCell>
    </TableRow>
  )
}

type TasksTableProps = {
  rows: Task[]
  selectedId: string | null
  completion: ReturnType<typeof useTaskCompletion>
  emptyText: string
  isPending: boolean
  isError: boolean
  hasMore: boolean
  isFetchingMore: boolean
  onOpen: (id: string) => void
  onLoadMore: () => void
}

export function TasksTable({
  rows,
  selectedId,
  completion,
  emptyText,
  isPending,
  isError,
  hasMore,
  isFetchingMore,
  onOpen,
  onLoadMore,
}: TasksTableProps) {
  const { t } = useTranslation()
  const references = useTaskReferences()
  const scrollRef = useRef<HTMLDivElement>(null)

  return (
    <div
      ref={scrollRef}
      className="min-h-96 flex-1 basis-0 overflow-auto rounded-xl border bg-card"
    >
      {isError ? (
        <Alert variant="destructive" className="m-3 w-auto">
          <AlertDescription>{t("common.error")}</AlertDescription>
        </Alert>
      ) : null}
      <table className="w-full min-w-max table-fixed border-separate border-spacing-0 text-sm [&_td]:border-b">
        <colgroup>
          {COLUMNS.map((width, index) => (
            <col key={index} className={width} />
          ))}
        </colgroup>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className={HEAD} />
            <TableHead className={HEAD}>{t("tasks.name")}</TableHead>
            <TableHead className={HEAD}>{t("tasks.project")}</TableHead>
            <TableHead className={HEAD}>{t("tasks.milestone")}</TableHead>
            <TableHead className={HEAD}>{t("tasks.category")}</TableHead>
            <TableHead className={HEAD}>{t("tasks.plannedDate")}</TableHead>
            <TableHead className={HEAD}>{t("tasks.estimate")}</TableHead>
            <TableHead className={HEAD}>{t("tasks.spent")}</TableHead>
            <TableHead className={HEAD}>{t("tasks.statusLabel")}</TableHead>
            <TableHead className={HEAD} />
          </TableRow>
        </TableHeader>
        <TableBody>
          {isPending
            ? Array.from({ length: 8 }, (_, index) => (
                <TableRow key={index} className="h-10">
                  <TableCell colSpan={COLUMNS.length} className="p-1">
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))
            : null}
          {!isPending && !isError && rows.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell
                colSpan={COLUMNS.length}
                className="h-24 text-center text-muted-foreground"
              >
                {emptyText}
              </TableCell>
            </TableRow>
          ) : null}
          {rows.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              references={references}
              selected={task.id === selectedId}
              completion={completion}
              onOpen={onOpen}
            />
          ))}
        </TableBody>
      </table>
      {hasMore && !isFetchingMore ? <RowsSentinel root={scrollRef} onVisible={onLoadMore} /> : null}
    </div>
  )
}
