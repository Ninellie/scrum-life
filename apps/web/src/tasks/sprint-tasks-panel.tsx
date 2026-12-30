import { useEffect, useMemo, useState, type FormEvent, type KeyboardEvent } from "react"
import { MoreHorizontalIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ApiError } from "@/api/api-error"
import { todayLocal } from "@/budget/budget-utils"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { getSprintStatus } from "@/sprints/sprint-utils"
import { useSprint, type Sprint } from "@/sprints/use-sprints"
import { useStatCategories } from "@/stats/use-stats"
import { CreateFirstProject } from "@/tasks/create-first-project"
import { readLastProjectId, writeLastProjectId } from "@/tasks/last-project-storage"
import { SprintProjectsPanel } from "@/tasks/sprint-projects-panel"
import { TaskDialog } from "@/tasks/task-dialog"
import {
  defaultSprintDeadline,
  formatHours,
  formatTaskDay,
  groupTasksByDeadline,
  openTasks,
  sprintDays,
} from "@/tasks/task-utils"
import {
  toTaskRequest,
  useBacklogTasks,
  useCreateTask,
  useDeleteTask,
  useMilestones,
  useProjects,
  useSprintTasks,
  useUpdateTask,
  type Project,
  type Task,
} from "@/tasks/use-tasks"

const LG_QUERY = "(min-width: 1024px)"

function useLgScreen() {
  const [matches, setMatches] = useState(() => window.matchMedia(LG_QUERY).matches)

  useEffect(() => {
    const media = window.matchMedia(LG_QUERY)
    const onChange = () => setMatches(media.matches)
    media.addEventListener("change", onChange)
    return () => media.removeEventListener("change", onChange)
  }, [])

  return matches
}

function resolveProjectId(projects: Project[], preferred: string | null) {
  if (preferred && projects.some((project) => project.id === preferred)) {
    return preferred
  }

  return projects[0]?.id ?? ""
}

type QuickAddProps = {
  placeholder: string
  projects: Project[]
  projectId: string
  deadlineDate: string | null
  onProjectChange: (id: string) => void
}

function QuickAddTask({
  placeholder,
  projects,
  projectId,
  deadlineDate,
  onProjectChange,
}: QuickAddProps) {
  const { t } = useTranslation()
  const create = useCreateTask()
  const [name, setName] = useState("")
  const [localError, setLocalError] = useState<string | null>(null)
  const error = localError ?? (create.error instanceof ApiError ? create.error.message : null)

  function submit() {
    const trimmed = name.trim()
    if (!trimmed) {
      return
    }

    if (!projectId) {
      setLocalError(t("tasks.projectRequired"))
      return
    }

    setLocalError(null)
    create.mutate(
      {
        projectId,
        milestoneId: null,
        name: trimmed,
        description: null,
        categoryId: null,
        storyMinutes: null,
        deadlineDate,
        completedAt: null,
      },
      {
        onSuccess: () => setName(""),
      }
    )
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    submit()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault()
      submit()
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <Input
          value={name}
          maxLength={200}
          autoComplete="off"
          placeholder={placeholder}
          aria-label={placeholder}
          disabled={create.isPending}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={handleKeyDown}
        />
        <Select value={projectId || undefined} onValueChange={onProjectChange}>
          <SelectTrigger className="w-36 shrink-0" aria-label={t("tasks.project")} size="sm">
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
        {create.isPending ? <Spinner /> : null}
      </div>
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
    </form>
  )
}

type TaskRowProps = {
  task: Task
  project: Project | undefined
  days: string[]
  sprintEndDate: string
  backlog?: boolean
  onOpen: (task: Task) => void
}

function TaskRow({ task, project, days, sprintEndDate, backlog, onOpen }: TaskRowProps) {
  const { t, i18n } = useTranslation()
  const update = useUpdateTask()
  const remove = useDeleteTask()
  const completed = Boolean(task.completedAt)
  const pending = update.isPending || remove.isPending
  const hours =
    task.storyMinutes != null ? t("tasks.hours", { hours: formatHours(task.storyMinutes, i18n.language) }) : null

  function patch(next: Parameters<typeof toTaskRequest>[1]) {
    update.mutate({ id: task.id!, body: toTaskRequest(task, next) })
  }

  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-lg px-1 py-1",
        completed && "opacity-50"
      )}
    >
      <Checkbox
        checked={completed}
        disabled={pending}
        aria-label={completed ? t("tasks.reopen") : t("tasks.complete")}
        onCheckedChange={(checked) =>
          patch({ completedAt: checked === true ? new Date().toISOString() : null })
        }
      />
      {project?.color ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <span
              tabIndex={0}
              aria-label={project.name ?? t("tasks.project")}
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: project.color }}
            />
          </TooltipTrigger>
          <TooltipContent>{project.name}</TooltipContent>
        </Tooltip>
      ) : (
        <span className="size-2.5 shrink-0 rounded-full bg-muted" />
      )}
      <button
        type="button"
        className="min-w-0 flex-1 break-words text-left text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/30"
        onClick={() => onOpen(task)}
      >
        {task.name || t("tasks.untitled")}
      </button>
      {hours ? <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{hours}</span> : null}
      {backlog ? (
        <Button
          type="button"
          variant="outline"
          size="xs"
          disabled={pending}
          onClick={() => patch({ deadlineDate: sprintEndDate })}
        >
          {t("tasks.toSprint")}
        </Button>
      ) : null}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={t("tasks.more")}
            disabled={pending}
          >
            <MoreHorizontalIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto min-w-40">
          <DropdownMenuGroup>
            {backlog ? null : (
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>{t("tasks.moveToDay")}</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuGroup>
                    {days.map((date) => (
                      <DropdownMenuItem
                        key={date}
                        disabled={date === task.deadlineDate}
                        onSelect={() => patch({ deadlineDate: date })}
                      >
                        {formatTaskDay(date, i18n.language)}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuGroup>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            )}
            {backlog ? null : (
              <DropdownMenuItem onSelect={() => patch({ deadlineDate: null })}>
                {t("tasks.toBacklog")}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem variant="destructive" onSelect={() => remove.mutate(task.id!)}>
              {t("common.delete")}
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

function TaskListSkeleton() {
  return (
    <div className="flex flex-col gap-2">
      <Skeleton className="h-8 w-full" />
      <Skeleton className="h-8 w-full" />
      <Skeleton className="h-8 w-3/4" />
    </div>
  )
}

type ColumnProps = {
  title: string
  emptyTitle: string
  emptyDescription: string
  loading: boolean
  error: unknown
  tasks: Task[]
  grouped?: boolean
  backlog?: boolean
  projects: Project[]
  projectById: Map<string, Project>
  projectId: string
  days: string[]
  sprint: Sprint
  deadlineDate: string | null
  onProjectChange: (id: string) => void
  onOpen: (task: Task) => void
}

function TaskColumn({
  title,
  emptyTitle,
  emptyDescription,
  loading,
  error,
  tasks,
  grouped,
  backlog,
  projects,
  projectById,
  projectId,
  days,
  sprint,
  deadlineDate,
  onProjectChange,
  onOpen,
}: ColumnProps) {
  const { t, i18n } = useTranslation()
  const groups = grouped ? groupTasksByDeadline(tasks) : null

  return (
    <section className="flex min-w-0 flex-col gap-3" aria-label={title}>
      <h2 className="text-sm font-medium">{title}</h2>
      <QuickAddTask
        placeholder={t("tasks.newTask")}
        projects={projects}
        projectId={projectId}
        deadlineDate={deadlineDate}
        onProjectChange={onProjectChange}
      />
      {loading ? <TaskListSkeleton /> : null}
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>
            {error instanceof ApiError ? error.message : t("common.error")}
          </AlertDescription>
        </Alert>
      ) : null}
      {!loading && !error && tasks.length === 0 ? (
        <Empty className="p-6">
          <EmptyHeader>
            <EmptyTitle>{emptyTitle}</EmptyTitle>
            <EmptyDescription>{emptyDescription}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : null}
      {!loading && !error && groups
        ? groups.map(([date, dayTasks]) => (
            <div key={date} className="flex flex-col gap-1">
              <h3 className="text-xs font-medium text-muted-foreground">
                {formatTaskDay(date, i18n.language)}
              </h3>
              {dayTasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  project={projectById.get(task.projectId ?? "")}
                  days={days}
                  sprintEndDate={sprint.endDate!}
                  onOpen={onOpen}
                />
              ))}
            </div>
          ))
        : null}
      {!loading && !error && !grouped
        ? tasks.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              project={projectById.get(task.projectId ?? "")}
              days={days}
              sprintEndDate={sprint.endDate!}
              backlog={backlog}
              onOpen={onOpen}
            />
          ))
        : null}
    </section>
  )
}

export function SprintTasksPanel({ sprint }: { sprint: Sprint }) {
  const { t } = useTranslation()
  const wide = useLgScreen()
  const today = todayLocal()
  const projectsQuery = useProjects()
  const milestonesQuery = useMilestones()
  const categoriesQuery = useStatCategories()
  const sprintTasks = useSprintTasks(sprint.startDate!, sprint.endDate!)
  const backlogTasks = useBacklogTasks()
  const currentSprint = useSprint("current", today)
  const update = useUpdateTask()

  const projects = projectsQuery.data
  const [preferredProjectId, setPreferredProjectId] = useState(() => readLastProjectId())
  const projectId = resolveProjectId(projects ?? [], preferredProjectId)
  const [editing, setEditing] = useState<Task | null>(null)

  const projectById = useMemo(
    () => new Map((projects ?? []).map((project) => [project.id ?? "", project])),
    [projects]
  )
  const days = sprintDays(sprint)
  const tasks = sprintTasks.data ?? []
  const unfinished = openTasks(tasks)
  const showMoveToCurrent =
    getSprintStatus(sprint, today) === "past" &&
    unfinished.length > 0 &&
    Boolean(currentSprint.data?.id) &&
    currentSprint.data?.id !== sprint.id

  function handleProjectChange(id: string) {
    setPreferredProjectId(id)
    writeLastProjectId(id)
  }

  async function moveOpenToCurrent() {
    const endDate = currentSprint.data?.endDate
    if (!endDate) {
      return
    }

    await Promise.all(
      unfinished.map((task) =>
        update.mutateAsync({
          id: task.id!,
          body: toTaskRequest(task, { deadlineDate: endDate }),
        })
      )
    )
  }

  if (projectsQuery.isPending) {
    return <TaskListSkeleton />
  }

  if (projectsQuery.isError) {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          {projectsQuery.error instanceof ApiError ? projectsQuery.error.message : t("common.error")}
        </AlertDescription>
      </Alert>
    )
  }

  const projectList = projects ?? []
  const hasProjects = projectList.length > 0

  const sprintColumn = hasProjects ? (
    <TaskColumn
      title={t("tasks.sprint")}
      emptyTitle={t("tasks.emptySprintTitle")}
      emptyDescription={t("tasks.emptySprintDescription")}
      loading={sprintTasks.isPending}
      error={sprintTasks.error}
      tasks={tasks}
      grouped
      projects={projectList}
      projectById={projectById}
      projectId={projectId}
      days={days}
      sprint={sprint}
      deadlineDate={defaultSprintDeadline(sprint, today)}
      onProjectChange={handleProjectChange}
      onOpen={setEditing}
    />
  ) : (
    <CreateFirstProject />
  )

  const backlogColumn = hasProjects ? (
    <TaskColumn
      title={t("tasks.backlog")}
      emptyTitle={t("tasks.emptyBacklogTitle")}
      emptyDescription={t("tasks.emptyBacklogDescription")}
      loading={backlogTasks.isPending}
      error={backlogTasks.error}
      tasks={backlogTasks.data ?? []}
      backlog
      projects={projectList}
      projectById={projectById}
      projectId={projectId}
      days={days}
      sprint={sprint}
      deadlineDate={null}
      onProjectChange={handleProjectChange}
      onOpen={setEditing}
    />
  ) : (
    <section className="flex min-w-0 flex-col gap-3" aria-label={t("tasks.backlog")}>
      <h2 className="text-sm font-medium">{t("tasks.backlog")}</h2>
    </section>
  )

  const projectsColumn = <SprintProjectsPanel />

  return (
    <div className="flex flex-col gap-4">
      {showMoveToCurrent ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="self-start"
          disabled={update.isPending}
          onClick={() => void moveOpenToCurrent()}
        >
          {update.isPending ? <Spinner data-icon="inline-start" /> : null}
          {t("tasks.moveToCurrent")}
        </Button>
      ) : null}

      {wide ? (
        <div className="grid grid-cols-[2fr_1fr_1fr] gap-8">
          <div className="min-w-0">{sprintColumn}</div>
          <div className="min-w-0">{backlogColumn}</div>
          <div className="min-w-0">{projectsColumn}</div>
        </div>
      ) : (
        <Tabs defaultValue="sprint">
          <TabsList>
            <TabsTrigger value="sprint">{t("tasks.sprint")}</TabsTrigger>
            <TabsTrigger value="backlog">{t("tasks.backlog")}</TabsTrigger>
            <TabsTrigger value="projects">{t("tasks.projects")}</TabsTrigger>
          </TabsList>
          <TabsContent value="sprint">{sprintColumn}</TabsContent>
          <TabsContent value="backlog">{backlogColumn}</TabsContent>
          <TabsContent value="projects">{projectsColumn}</TabsContent>
        </Tabs>
      )}

      {editing && hasProjects ? (
        <TaskDialog
          key={editing.id}
          task={editing}
          projects={projectList}
          milestones={milestonesQuery.data ?? []}
          categories={categoriesQuery.data ?? []}
          open
          onOpenChange={(open) => {
            if (!open) {
              setEditing(null)
            }
          }}
        />
      ) : null}
    </div>
  )
}
