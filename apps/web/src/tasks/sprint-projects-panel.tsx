import { useMemo, useState, type FormEvent, type KeyboardEvent } from "react"
import { PlusIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ApiError } from "@/api/api-error"
import { ColorPicker } from "@/components/color-picker"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { CATEGORY_PALETTE } from "@/lib/category-colors"
import {
  useCreateMilestone,
  useCreateProject,
  useMilestones,
  useProjects,
  type Milestone,
  type Project,
} from "@/tasks/use-tasks"

const PROJECT_NAME_ID = "new-project-name"

function NewProjectDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useTranslation()
  const create = useCreateProject()
  const [name, setName] = useState("")
  const [color, setColor] = useState<string>(CATEGORY_PALETTE[0])
  const [localError, setLocalError] = useState<string | null>(null)

  const apiError = create.error instanceof ApiError ? create.error : null
  const nameErrors = apiError?.fieldErrors.name?.map((message) => ({ message }))
  const colorErrors = apiError?.fieldErrors.color?.map((message) => ({ message }))

  function reset() {
    setName("")
    setColor(CATEGORY_PALETTE[0])
    setLocalError(null)
    create.reset()
  }

  function handleOpenChange(next: boolean) {
    if (!next) {
      reset()
    }
    onOpenChange(next)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLocalError(null)

    const trimmed = name.trim()
    if (!trimmed) {
      setLocalError(t("tasks.projectNameRequired"))
      return
    }

    create.mutate(
      { name: trimmed, color },
      {
        onSuccess: () => {
          reset()
          onOpenChange(false)
        },
      }
    )
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("tasks.newProject")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <FieldGroup className="gap-4">
            <Field data-invalid={Boolean(localError || nameErrors)}>
              <FieldLabel htmlFor={PROJECT_NAME_ID}>{t("tasks.name")}</FieldLabel>
              <Input
                id={PROJECT_NAME_ID}
                maxLength={64}
                autoComplete="off"
                value={name}
                aria-invalid={Boolean(localError || nameErrors)}
                onChange={(event) => setName(event.target.value)}
              />
              <FieldError errors={localError ? [{ message: localError }] : nameErrors} />
            </Field>
            <Field data-invalid={Boolean(colorErrors)}>
              <FieldLabel>{t("tasks.projectColor")}</FieldLabel>
              <ColorPicker
                value={color}
                label={t("tasks.projectColor")}
                disabled={create.isPending}
                onChange={setColor}
              />
              <FieldError errors={colorErrors} />
            </Field>
          </FieldGroup>
          {apiError && !nameErrors && !colorErrors ? (
            <Alert variant="destructive">
              <AlertDescription>{apiError.message}</AlertDescription>
            </Alert>
          ) : null}
          <DialogFooter>
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? <Spinner data-icon="inline-start" /> : null}
              {t("tasks.createProject")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function MilestoneCreateField({
  projectId,
  onClose,
}: {
  projectId: string
  onClose: () => void
}) {
  const { t } = useTranslation()
  const create = useCreateMilestone()
  const [name, setName] = useState("")
  const error = create.error instanceof ApiError ? create.error : null
  const nameErrors = error?.fieldErrors.name?.map((message) => ({ message }))

  function submit() {
    const trimmed = name.trim()
    if (!trimmed) {
      return
    }

    create.mutate(
      { projectId, name: trimmed },
      {
        onSuccess: () => {
          setName("")
          onClose()
        },
      }
    )
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault()
      submit()
    }

    if (event.key === "Escape") {
      event.preventDefault()
      onClose()
    }
  }

  return (
    <div className="flex flex-col gap-1 pl-5">
      <Input
        value={name}
        maxLength={64}
        autoComplete="off"
        autoFocus
        placeholder={t("tasks.newMilestone")}
        aria-label={t("tasks.newMilestone")}
        aria-invalid={Boolean(nameErrors)}
        disabled={create.isPending}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={handleKeyDown}
      />
      <FieldError errors={nameErrors} />
      {error && !nameErrors ? (
        <Alert variant="destructive">
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      ) : null}
    </div>
  )
}

function ProjectBlock({
  project,
  milestones,
  adding,
  onAdd,
  onCloseAdd,
}: {
  project: Project
  milestones: Milestone[]
  adding: boolean
  onAdd: () => void
  onCloseAdd: () => void
}) {
  const { t } = useTranslation()

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <span
          className="size-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: project.color ?? undefined }}
        />
        <span className="min-w-0 flex-1 truncate text-sm">{project.name}</span>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={t("tasks.addMilestone")}
          onClick={onAdd}
        >
          <PlusIcon />
        </Button>
      </div>
      {milestones.map((milestone) => (
        <p key={milestone.id} className="pl-5 text-sm text-muted-foreground">
          {milestone.name || t("tasks.untitled")}
        </p>
      ))}
      {adding ? <MilestoneCreateField projectId={project.id!} onClose={onCloseAdd} /> : null}
    </div>
  )
}

export function SprintProjectsPanel() {
  const { t } = useTranslation()
  const projectsQuery = useProjects()
  const milestonesQuery = useMilestones()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [addingProjectId, setAddingProjectId] = useState<string | null>(null)

  const milestonesByProject = useMemo(() => {
    const map = new Map<string, Milestone[]>()
    for (const milestone of milestonesQuery.data ?? []) {
      const projectId = milestone.projectId ?? ""
      const list = map.get(projectId)
      if (list) {
        list.push(milestone)
      } else {
        map.set(projectId, [milestone])
      }
    }
    return map
  }, [milestonesQuery.data])

  const loading = projectsQuery.isPending || milestonesQuery.isPending
  const error = projectsQuery.error ?? milestonesQuery.error

  return (
    <section className="flex min-w-0 flex-col gap-3" aria-label={t("tasks.projects")}>
      <div className="flex items-center gap-2">
        <h2 className="text-sm font-medium">{t("tasks.projects")}</h2>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          className="ml-auto"
          aria-label={t("tasks.addProject")}
          onClick={() => setDialogOpen(true)}
        >
          <PlusIcon />
        </Button>
      </div>
      {loading ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-3/4" />
        </div>
      ) : null}
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>
            {error instanceof ApiError ? error.message : t("common.error")}
          </AlertDescription>
        </Alert>
      ) : null}
      {!loading && !error
        ? (projectsQuery.data ?? []).map((project) => (
            <ProjectBlock
              key={project.id}
              project={project}
              milestones={milestonesByProject.get(project.id ?? "") ?? []}
              adding={addingProjectId === project.id}
              onAdd={() => setAddingProjectId(project.id ?? null)}
              onCloseAdd={() => setAddingProjectId(null)}
            />
          ))
        : null}
      <NewProjectDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </section>
  )
}
