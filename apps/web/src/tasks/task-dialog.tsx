import { useMemo, useState, type FormEvent } from "react"
import { useTranslation } from "react-i18next"

import { ApiError } from "@/api/api-error"
import { todayLocal } from "@/budget/budget-utils"
import { collectMessages, fieldInvalid } from "@/budget/error-messages"
import { DatePicker } from "@/components/date-picker"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { InlineDelete } from "@/sprints/inline-delete"
import { minutesToHours, parseHours } from "@/tasks/task-utils"
import {
  toTaskRequest,
  useDeleteTask,
  useUpdateTask,
  type Milestone,
  type Project,
  type Task,
} from "@/tasks/use-tasks"
import type { StatCategory } from "@/stats/use-stats"

const NONE = "__none__"

type TaskDialogProps = {
  task: Task
  projects: Project[]
  milestones: Milestone[]
  categories: StatCategory[]
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function TaskDialog({
  task,
  projects,
  milestones,
  categories,
  open,
  onOpenChange,
}: TaskDialogProps) {
  const { t } = useTranslation()
  const update = useUpdateTask()
  const remove = useDeleteTask()

  const [name, setName] = useState(task.name ?? "")
  const [description, setDescription] = useState(task.description ?? "")
  const [projectId, setProjectId] = useState(task.projectId ?? "")
  const [milestoneId, setMilestoneId] = useState(task.milestoneId ?? NONE)
  const [categoryId, setCategoryId] = useState(task.categoryId ?? NONE)
  const [hoursText, setHoursText] = useState(
    task.storyMinutes != null ? String(minutesToHours(task.storyMinutes)) : ""
  )
  const [deadlineDate, setDeadlineDate] = useState(task.deadlineDate ?? "")
  const [localError, setLocalError] = useState<string | null>(null)

  const projectMilestones = useMemo(
    () => milestones.filter((milestone) => milestone.projectId === projectId),
    [milestones, projectId]
  )

  const messages = collectMessages(update.error, localError)
  const pending = update.isPending || remove.isPending

  function handleProjectChange(nextProjectId: string) {
    setProjectId(nextProjectId)
    const stillValid = milestones.some(
      (milestone) => milestone.id === milestoneId && milestone.projectId === nextProjectId
    )
    if (!stillValid) {
      setMilestoneId(NONE)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLocalError(null)

    if (!projectId) {
      setLocalError(t("tasks.projectRequired"))
      return
    }

    const storyMinutes = parseHours(hoursText)
    if (storyMinutes === undefined) {
      setLocalError(t("tasks.invalidEstimate"))
      return
    }

    update.mutate(
      {
        id: task.id!,
        body: toTaskRequest(task, {
          projectId,
          milestoneId: milestoneId === NONE ? null : milestoneId,
          name: name.trim() || null,
          description: description.trim() || null,
          categoryId: categoryId === NONE ? null : categoryId,
          storyMinutes,
          deadlineDate: deadlineDate || null,
        }),
      },
      { onSuccess: () => onOpenChange(false) }
    )
  }

  function handleDelete() {
    remove.mutate(task.id!, { onSuccess: () => onOpenChange(false) })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("tasks.editTitle")}</DialogTitle>
          <DialogDescription>{t("tasks.editDescription")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <FieldGroup className="gap-4">
            <Field>
              <FieldLabel htmlFor="task-name">{t("tasks.name")}</FieldLabel>
              <Input
                id="task-name"
                maxLength={200}
                autoComplete="off"
                value={name}
                aria-invalid={fieldInvalid(update.error, "name")}
                onChange={(event) => setName(event.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="task-description">{t("tasks.description")}</FieldLabel>
              <Textarea
                id="task-description"
                maxLength={500}
                value={description}
                aria-invalid={fieldInvalid(update.error, "description")}
                onChange={(event) => setDescription(event.target.value)}
              />
            </Field>
            <Field data-invalid={fieldInvalid(update.error, "projectId")}>
              <FieldLabel htmlFor="task-project">{t("tasks.project")}</FieldLabel>
              <Select value={projectId} onValueChange={handleProjectChange}>
                <SelectTrigger id="task-project" className="w-full" aria-invalid={fieldInvalid(update.error, "projectId")}>
                  <SelectValue placeholder={t("tasks.project")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {projects.map((project) => (
                      <SelectItem key={project.id} value={project.id!}>
                        {project.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <Field data-invalid={fieldInvalid(update.error, "milestoneId")}>
              <FieldLabel htmlFor="task-milestone">{t("tasks.milestone")}</FieldLabel>
              <Select value={milestoneId} onValueChange={setMilestoneId}>
                <SelectTrigger id="task-milestone" className="w-full">
                  <SelectValue placeholder={t("tasks.noMilestone")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value={NONE}>{t("tasks.noMilestone")}</SelectItem>
                    {projectMilestones.map((milestone) => (
                      <SelectItem key={milestone.id} value={milestone.id!}>
                        {milestone.name || t("tasks.untitledMilestone")}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <Field data-invalid={fieldInvalid(update.error, "categoryId")}>
              <FieldLabel htmlFor="task-category">{t("tasks.category")}</FieldLabel>
              <Select value={categoryId} onValueChange={setCategoryId}>
                <SelectTrigger id="task-category" className="w-full">
                  <SelectValue placeholder={t("tasks.noCategory")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value={NONE}>{t("tasks.noCategory")}</SelectItem>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={category.id!}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="task-estimate">{t("tasks.estimate")}</FieldLabel>
              <Input
                id="task-estimate"
                inputMode="decimal"
                autoComplete="off"
                value={hoursText}
                aria-invalid={fieldInvalid(update.error, "storyMinutes")}
                onChange={(event) => setHoursText(event.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="task-deadline">{t("tasks.deadline")}</FieldLabel>
              <div className="flex items-center gap-2">
                {deadlineDate ? (
                  <DatePicker
                    value={deadlineDate}
                    aria-label={t("tasks.deadline")}
                    onChange={setDeadlineDate}
                  />
                ) : (
                  <Button
                    id="task-deadline"
                    type="button"
                    variant="outline"
                    className="flex-1 justify-start font-normal"
                    onClick={() => setDeadlineDate(todayLocal())}
                  >
                    {t("tasks.setDeadline")}
                  </Button>
                )}
                {deadlineDate ? (
                  <Button type="button" variant="ghost" onClick={() => setDeadlineDate("")}>
                    {t("tasks.clearDeadline")}
                  </Button>
                ) : null}
              </div>
            </Field>
          </FieldGroup>
          {messages.length > 0 ? (
            <Alert variant="destructive">
              <AlertDescription>{messages.join(" ")}</AlertDescription>
            </Alert>
          ) : null}
          {remove.error instanceof ApiError ? (
            <Alert variant="destructive">
              <AlertDescription>{remove.error.message}</AlertDescription>
            </Alert>
          ) : null}
          <DialogFooter className="sm:justify-between">
            <InlineDelete isPending={remove.isPending} onConfirm={handleDelete} />
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>
                {t("common.cancel")}
              </Button>
              <Button type="submit" disabled={pending}>
                {update.isPending ? <Spinner data-icon="inline-start" /> : null}
                {t("common.save")}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
