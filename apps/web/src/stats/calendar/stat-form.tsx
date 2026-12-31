import { useState, type FocusEvent, type KeyboardEvent, type ReactNode, type Ref } from "react"
import { useTranslation } from "react-i18next"

import { CellInput, CommitInput } from "@/budget/cell-input"
import { fieldInvalid } from "@/budget/error-messages"
import { DatePicker } from "@/components/date-picker"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { StatCategoryPicker } from "@/stats/stat-category-picker"
import { useStatFormat } from "@/stats/stat-format"
import {
  datePart,
  durationUntil,
  endOf,
  isNextDay,
  timePart,
  withDate,
  withTime,
} from "@/stats/stat-time"
import { TimeInput } from "@/stats/time-input"
import { useStatCategories } from "@/stats/use-stats"
import { TaskPicker } from "@/tasks/task-picker"
import type { Task } from "@/tasks/use-tasks"

const LABEL_CLASS = "text-xs font-medium text-muted-foreground"
const TIME_FIELD_CLASS = "h-8 bg-input/50 px-2.5"
const NAME_CLASS = "h-10 px-2 text-lg font-semibold"

export type StatFormValues = {
  name: string | null
  categoryId: string | null
  startAt: string
  durationMinutes: number
  description: string | null
  taskId: string | null
}

type StatFormProps = {
  values: StatFormValues
  onChange: (patch: Partial<StatFormValues>) => void
  /** Save error of the event, used to mark invalid fields. */
  error?: Error | null
  nameRef?: Ref<HTMLInputElement>
  /** The name is reported on every keystroke instead of on blur or Enter. */
  liveName?: boolean
  onNameBlur?: (event: FocusEvent<HTMLInputElement>) => void
  onNameKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void
  alert?: ReactNode
  footer: ReactNode
}

/** The fields of an event in the side panel; used for saved events and for a not yet created one. */
export function StatForm({
  values,
  onChange,
  error = null,
  nameRef,
  liveName = false,
  onNameBlur,
  onNameKeyDown,
  alert,
  footer,
}: StatFormProps) {
  const { t } = useTranslation()
  const format = useStatFormat()
  const categories = useStatCategories()
  const [descriptionDraft, setDescriptionDraft] = useState<string | null>(null)
  const [liveNameDraft, setLiveNameDraft] = useState<string | null>(null)

  const category = categories.data?.find((item) => item.id === values.categoryId)
  const multiplier = category?.multiplier ?? 0
  const hours = values.durationMinutes / 60
  const points = category ? hours * multiplier : 0
  const endAt = endOf(values.startAt, values.durationMinutes)

  /** A picked task fills in what the event does not have yet. */
  function changeTask(task: Task | null) {
    onChange({
      taskId: task?.id ?? null,
      ...(task?.categoryId && !values.categoryId ? { categoryId: task.categoryId } : null),
      ...(task?.name && !values.name?.trim() ? { name: task.name } : null),
    })
  }

  function commitDescription() {
    if (descriptionDraft === null) {
      return
    }

    if (descriptionDraft !== (values.description ?? "")) {
      onChange({ description: descriptionDraft.trim() ? descriptionDraft : null })
    }

    setDescriptionDraft(null)
  }

  function commitLiveName(event: FocusEvent<HTMLInputElement>) {
    if (liveNameDraft === null) {
      onNameBlur?.(event)
      return
    }

    const name = liveNameDraft.trim() ? liveNameDraft.trim() : null
    if (name !== (values.name ?? null)) {
      onChange({ name })
    }

    setLiveNameDraft(null)
    onNameBlur?.(event)
  }

  function handleLiveNameKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    onNameKeyDown?.(event)
    if (event.key === "Enter" && !event.defaultPrevented) {
      event.currentTarget.blur()
    }
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      {liveName ? (
        <CellInput
          ref={nameRef}
          data-stat-name=""
          maxLength={200}
          autoComplete="off"
          placeholder={t("stats.calendar.untitled")}
          aria-label={t("stats.name")}
          className={NAME_CLASS}
          value={liveNameDraft ?? values.name ?? ""}
          onChange={(event) => {
            const next = event.target.value
            setLiveNameDraft(next)
            onChange({ name: next || null })
          }}
          onBlur={commitLiveName}
          onKeyDown={handleLiveNameKeyDown}
        />
      ) : (
        <CommitInput
          ref={nameRef}
          maxLength={200}
          placeholder={t("stats.calendar.untitled")}
          aria-label={t("stats.name")}
          aria-invalid={fieldInvalid(error, "name")}
          className={NAME_CLASS}
          value={values.name ?? ""}
          onCommit={(name) => onChange({ name: name.trim() ? name : null })}
        />
      )}

      <div className="flex flex-col gap-1.5">
        <span className={LABEL_CLASS}>{t("stats.category.label")}</span>
        <StatCategoryPicker
          value={values.categoryId}
          invalid={fieldInvalid(error, "categoryId")}
          onChange={(categoryId) => onChange({ categoryId })}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <span className={LABEL_CLASS}>{t("tasks.task")}</span>
        <TaskPicker value={values.taskId} onChange={changeTask} />
      </div>

      <div className="flex flex-col gap-1.5">
        <span className={LABEL_CLASS}>{t("stats.date")}</span>
        <DatePicker
          aria-label={t("stats.date")}
          value={datePart(values.startAt)}
          invalid={fieldInvalid(error, "startAt")}
          onChange={(date) => onChange({ startAt: withDate(values.startAt, date) })}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <span className={LABEL_CLASS}>{t("stats.start")}</span>
          <TimeInput
            aria-label={t("stats.start")}
            className={TIME_FIELD_CLASS}
            value={timePart(values.startAt)}
            onCommit={(time) => onChange({ startAt: withTime(values.startAt, time) })}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className={LABEL_CLASS}>
            {t("stats.end")}
            {isNextDay(values.startAt, values.durationMinutes) ? (
              <span className="ml-1 font-normal">{t("stats.nextDay")}</span>
            ) : null}
          </span>
          <TimeInput
            aria-label={t("stats.end")}
            className={TIME_FIELD_CLASS}
            value={timePart(endAt)}
            onCommit={(time) => onChange({ durationMinutes: durationUntil(values.startAt, time) })}
          />
        </div>
      </div>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-muted-foreground">{t("stats.duration.label")}</dt>
        <dd className="text-right font-medium tabular-nums">
          {format.duration(values.durationMinutes)}
        </dd>
        <dt className="text-muted-foreground">{t("stats.points")}</dt>
        <dd className={cn("text-right font-medium tabular-nums", points < 0 && "text-destructive")}>
          {category
            ? `${format.points(hours)} × ${format.points(multiplier)} = ${format.points(points)}`
            : format.points(0)}
        </dd>
      </dl>

      <div className="flex flex-col gap-1.5">
        <span className={LABEL_CLASS}>{t("stats.description")}</span>
        <Textarea
          maxLength={500}
          rows={3}
          aria-label={t("stats.description")}
          aria-invalid={fieldInvalid(error, "description")}
          value={descriptionDraft ?? values.description ?? ""}
          onChange={(event) => setDescriptionDraft(event.target.value)}
          onBlur={commitDescription}
        />
      </div>

      {alert}
      {footer}
    </div>
  )
}
