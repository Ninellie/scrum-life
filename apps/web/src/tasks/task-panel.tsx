import {
  lazy,
  Suspense,
  useEffect,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react"
import { PencilIcon, XIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { CommitInput } from "@/budget/cell-input"
import { DatePicker } from "@/components/date-picker"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { InlineDelete } from "@/sprints/inline-delete"
import { StatCategoryPicker } from "@/stats/stat-category-picker"
import { useStatFormat } from "@/stats/stat-format"
import { MilestonePicker } from "@/tasks/milestone-picker"
import { ProjectPicker } from "@/tasks/project-picker"
import { TaskDoneButton } from "@/tasks/task-done-button"
import { hoursInputValue, projectColor, taskStatus } from "@/tasks/task-utils"
import { useTaskEditor } from "@/tasks/use-task-editor"
import { useTaskReferences } from "@/tasks/use-task-references"
import { useDeleteTask, useTask, type Task } from "@/tasks/use-tasks"

const Markdown = lazy(() => import("@/tasks/markdown"))

const NAME_MAX_LENGTH = 200
const DESCRIPTION_MAX_LENGTH = 10_000
const DESCRIPTION_BOX = "min-h-72 flex-1 rounded-lg px-4 py-3 text-sm leading-relaxed"
const IGNORED_ESCAPE_TARGETS =
  "input, textarea, [role='dialog'], [role='menu'], [data-slot='popover-content']"

function Property({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </div>
  )
}

function TaskNameField({
  value,
  autoFocus,
  onCommit,
}: {
  value: string
  autoFocus: boolean
  onCommit: (name: string) => void
}) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState<string | null>(null)

  function commit() {
    if (draft !== null && draft.trim() !== value) {
      onCommit(draft.trim())
    }
    setDraft(null)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" || event.key === "Escape") {
      event.preventDefault()
      event.currentTarget.blur()
    }
  }

  return (
    <textarea
      autoFocus={autoFocus}
      rows={1}
      maxLength={NAME_MAX_LENGTH}
      value={draft ?? value}
      placeholder={t("tasks.untitled")}
      aria-label={t("tasks.name")}
      className="field-sizing-content w-full min-w-0 resize-none rounded-lg bg-transparent px-2 py-1 text-lg leading-snug font-semibold transition-colors outline-none placeholder:text-muted-foreground hover:bg-muted focus:bg-background focus:ring-2 focus:ring-ring"
      onChange={(event) => setDraft(event.target.value.replace(/\n/g, " "))}
      onBlur={commit}
      onKeyDown={handleKeyDown}
    />
  )
}

function TaskDescription({
  value,
  onCommit,
}: {
  value: string
  onCommit: (description: string | null) => void
}) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState<string | null>(null)

  function commit() {
    if (draft !== null && draft !== value) {
      onCommit(draft.trim() ? draft : null)
    }
    setDraft(null)
  }

  function handlePreviewClick(event: MouseEvent<HTMLDivElement>) {
    const onLink = event.target instanceof Element && event.target.closest("a")
    if (!onLink && !window.getSelection()?.toString()) {
      setDraft(value)
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-1.5">
      <div className="flex h-6 items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground">{t("tasks.description")}</span>
        {draft === null ? (
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={t("common.edit")}
            onClick={() => setDraft(value)}
          >
            <PencilIcon />
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">Markdown</span>
        )}
      </div>
      {draft === null ? (
        <div
          className={`${DESCRIPTION_BOX} cursor-text bg-background/60 transition-colors hover:bg-background`}
          onClick={handlePreviewClick}
        >
          {value ? (
            <Suspense fallback={<p className="whitespace-pre-wrap">{value}</p>}>
              <Markdown text={value} />
            </Suspense>
          ) : (
            <p className="text-muted-foreground">{t("tasks.descriptionPlaceholder")}</p>
          )}
        </div>
      ) : (
        <Textarea
          autoFocus
          maxLength={DESCRIPTION_MAX_LENGTH}
          value={draft}
          aria-label={t("tasks.description")}
          className={`${DESCRIPTION_BOX} bg-background md:text-sm`}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Escape" || (event.key === "Enter" && (event.ctrlKey || event.metaKey))) {
              event.preventDefault()
              event.currentTarget.blur()
            }
          }}
        />
      )}
    </div>
  )
}

function TaskFields({
  task,
  focusName,
  onToggle,
  onClose,
}: {
  task: Task
  focusName: boolean
  onToggle: (task: Task) => void
  onClose: () => void
}) {
  const { i18n, t } = useTranslation()
  const format = useStatFormat()
  const { projects } = useTaskReferences()
  const { save, changeProject, changeEstimate, invalidEstimate } = useTaskEditor(task)
  const remove = useDeleteTask()

  const project = projects.get(task.projectId!)
  const eventCount = task.eventCount ?? 0

  return (
    <div className="flex min-h-full flex-col gap-4 p-4">
      <div className="flex items-center gap-2">
        <TaskDoneButton
          done={Boolean(task.completedAt)}
          color={projectColor(project)}
          onToggle={() => onToggle(task)}
        />
        <span className="flex-1 text-sm text-muted-foreground">
          {t(`tasks.status.${taskStatus(task)}`)}
        </span>
        <InlineDelete
          isPending={remove.isPending}
          onConfirm={() => {
            remove.mutate(task.id!)
            onClose()
          }}
        />
        <Button variant="ghost" size="icon" aria-label={t("common.close")} onClick={onClose}>
          <XIcon />
        </Button>
      </div>

      <TaskNameField
        value={task.name ?? ""}
        autoFocus={focusName}
        onCommit={(name) => save({ name: name || null })}
      />

      <div className="grid grid-cols-2 gap-3">
        <Property label={t("tasks.project")}>
          <ProjectPicker value={task.projectId ?? null} onChange={changeProject} />
        </Property>
        <Property label={t("tasks.milestone")}>
          <MilestonePicker
            projectId={task.projectId!}
            value={task.milestoneId ?? null}
            onChange={(milestoneId) => save({ milestoneId })}
          />
        </Property>
        <Property label={t("tasks.category")}>
          <StatCategoryPicker
            value={task.categoryId ?? null}
            onChange={(categoryId) => save({ categoryId })}
          />
        </Property>
        <Property label={t("tasks.plannedDate")}>
          <DatePicker
            value={task.deadlineDate ?? null}
            placeholder={t("tasks.noDate")}
            clearLabel={t("tasks.toBacklog")}
            aria-label={t("tasks.plannedDate")}
            onChange={(deadlineDate) => save({ deadlineDate })}
            onClear={() => save({ deadlineDate: null })}
          />
        </Property>
        <Property label={t("tasks.estimate")}>
          <CommitInput
            inputMode="decimal"
            autoComplete="off"
            placeholder="—"
            aria-label={t("tasks.estimate")}
            aria-invalid={invalidEstimate}
            className="h-9 bg-input/50 px-3 tabular-nums"
            value={hoursInputValue(task.storyMinutes, i18n.language)}
            onCommit={changeEstimate}
          />
        </Property>
        <Property label={t("tasks.events")}>
          <p className="flex h-9 items-center text-sm tabular-nums">
            {eventCount > 0
              ? `${format.duration(task.eventMinutes ?? 0)} · ${t("tasks.eventCount", { count: eventCount })}`
              : t("tasks.noEvents")}
          </p>
        </Property>
      </div>

      <TaskDescription
        value={task.description ?? ""}
        onCommit={(description) => save({ description })}
      />
    </div>
  )
}

type TaskPanelProps = {
  taskId: string
  /** A task that was just created is ready for typing its name. */
  focusName: boolean
  onToggle: (task: Task) => void
  onClose: () => void
}

/** Side panel with the whole task; every field is edited in place. */
export function TaskPanel({ taskId, focusName, onToggle, onClose }: TaskPanelProps) {
  const { t } = useTranslation()
  const { data: task, isError } = useTask(taskId)

  useEffect(() => {
    function handleKeyDown(event: globalThis.KeyboardEvent) {
      const ignored =
        event.target instanceof Element && event.target.closest(IGNORED_ESCAPE_TARGETS)
      if (event.key === "Escape" && !event.defaultPrevented && !ignored) {
        onClose()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [onClose])

  return (
    <aside
      aria-label={t("tasks.task")}
      className="shrink-0 animate-in overflow-y-auto border-l bg-card duration-200 fade-in-0 slide-in-from-right-4 max-lg:absolute max-lg:inset-y-0 max-lg:right-0 max-lg:z-40 max-lg:w-full max-lg:max-w-xl max-lg:shadow-xl motion-reduce:animate-none lg:w-[min(36rem,42%)]"
    >
      {task ? (
        <TaskFields
          key={task.id}
          task={task}
          focusName={focusName}
          onToggle={onToggle}
          onClose={onClose}
        />
      ) : (
        <div className="flex flex-col gap-4 p-4">
          <Button
            variant="ghost"
            size="icon"
            className="self-end"
            aria-label={t("common.close")}
            onClick={onClose}
          >
            <XIcon />
          </Button>
          {isError ? (
            <Alert variant="destructive">
              <AlertDescription>{t("common.error")}</AlertDescription>
            </Alert>
          ) : (
            <>
              <Skeleton className="h-8 w-3/4" />
              <Skeleton className="h-32 w-full" />
              <Skeleton className="h-72 w-full" />
            </>
          )}
        </div>
      )}
    </aside>
  )
}
