import { useCallback, useMemo, useState } from "react"
import {
  FlagIcon,
  FolderKanbanIcon,
  PlusIcon,
  SettingsIcon,
  XIcon,
} from "lucide-react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Spinner } from "@/components/ui/spinner"
import { nextPaletteColor } from "@/lib/category-colors"
import { GraphPhysicsPanel } from "@/projects/graph-physics-panel"
import {
  readGraphPhysicsSettings,
  writeGraphPhysicsSettings,
  type GraphPhysicsSettings,
} from "@/projects/graph-physics"
import {
  buildProjectGraph,
  nextProjectName,
  seedGraphPositions,
  type ProjectGraphNode,
} from "@/projects/graph-model"
import { MilestonePanel } from "@/projects/milestone-panel"
import { ProjectGraph } from "@/projects/project-graph"
import { ProjectPanel } from "@/projects/project-panel"
import {
  readLastProjectId,
  writeLastProjectId,
} from "@/tasks/last-project-storage"
import { TaskPanel } from "@/tasks/task-panel"
import { useTaskCompletion } from "@/tasks/use-task-completion"
import {
  useCreateMilestone,
  useCreateProject,
  useCreateTask,
  useMilestones,
  useProjects,
  useTaskList,
  type Milestone,
  type Project,
  type Task,
} from "@/tasks/use-tasks"

const NO_PROJECTS: Project[] = []
const NO_MILESTONES: Milestone[] = []
const NO_TASKS: Task[] = []

type Selection =
  | { type: "project"; id: string }
  | { type: "milestone"; id: string }
  | { type: "task"; id: string }

function GraphSettings({
  physics,
  onChange,
  onReplayReveal,
}: {
  physics: GraphPhysicsSettings
  onChange: (settings: GraphPhysicsSettings) => void
  onReplayReveal: () => void
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="toolbar"
          size="icon-sm"
          aria-label={t("projects.physics.title")}
          aria-pressed={open}
        >
          <SettingsIcon />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 max-w-[calc(100vw-2rem)]">
        <div className="mb-3 flex items-center justify-between gap-2">
          <p className="font-medium">{t("projects.physics.title")}</p>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="size-7 bg-secondary"
            aria-label={t("common.close")}
            onClick={() => setOpen(false)}
          >
            <XIcon />
          </Button>
        </div>
        <GraphPhysicsPanel
          settings={physics}
          onChange={onChange}
          onReplayReveal={onReplayReveal}
        />
      </PopoverContent>
    </Popover>
  )
}

export function ProjectsPage() {
  const { t } = useTranslation()
  const projectsQuery = useProjects()
  const milestonesQuery = useMilestones()
  const tasksQuery = useTaskList({})
  const createProject = useCreateProject()
  const createMilestone = useCreateMilestone()
  const createTask = useCreateTask()
  const completion = useTaskCompletion({ moves: false })
  const [physics, setPhysics] = useState<GraphPhysicsSettings>(() =>
    readGraphPhysicsSettings()
  )
  const [replayNonce, setReplayNonce] = useState(0)
  const [selection, setSelection] = useState<Selection | null>(null)
  const [createdKey, setCreatedKey] = useState<string | null>(null)

  const projects = projectsQuery.data ?? NO_PROJECTS
  const milestones = milestonesQuery.data ?? NO_MILESTONES
  const tasks = tasksQuery.data ?? NO_TASKS
  const loading =
    projectsQuery.isPending || milestonesQuery.isPending || tasksQuery.isPending
  const failed =
    projectsQuery.isError || milestonesQuery.isError || tasksQuery.isError

  const graph = useMemo(
    () =>
      buildProjectGraph(projects, milestones, tasks, {
        untitledTask: t("tasks.untitled"),
        untitledMilestone: t("tasks.untitledMilestone"),
      }),
    [projects, milestones, tasks, t]
  )
  const seedPositions = useMemo(
    () => seedGraphPositions(projects, milestones, tasks),
    [projects, milestones, tasks]
  )

  const selectedNodeId = selection ? `${selection.type}:${selection.id}` : null
  const closePanel = useCallback(() => setSelection(null), [])

  const handlePhysicsChange = useCallback((settings: GraphPhysicsSettings) => {
    setPhysics(settings)
    writeGraphPhysicsSettings(settings)
  }, [])

  const contextProjectId = useMemo(() => {
    if (selection?.type === "project") {
      return selection.id
    }
    if (selection?.type === "milestone") {
      return (
        milestones.find((item) => item.id === selection.id)?.projectId ?? null
      )
    }
    if (selection?.type === "task") {
      return tasks.find((item) => item.id === selection.id)?.projectId ?? null
    }
    const lastId = readLastProjectId()
    if (lastId && projects.some((project) => project.id === lastId)) {
      return lastId
    }
    return projects[0]?.id ?? null
  }, [milestones, projects, selection, tasks])

  const contextMilestoneId = useMemo(() => {
    if (selection?.type === "milestone") {
      return selection.id
    }
    if (selection?.type === "task") {
      return tasks.find((item) => item.id === selection.id)?.milestoneId ?? null
    }
    return null
  }, [selection, tasks])

  async function ensureProjectId() {
    if (contextProjectId) {
      return contextProjectId
    }
    const created = await createProject.mutateAsync({
      name: nextProjectName(projects, t("tasks.defaultProject")),
      color: nextPaletteColor(projects.length),
      description: null,
      categoryId: null,
    })
    return created.id!
  }

  async function handleCreateProject() {
    try {
      const created = await createProject.mutateAsync({
        name: nextProjectName(projects, t("projects.defaultName")),
        color: nextPaletteColor(projects.length),
        description: null,
        categoryId: null,
      })
      writeLastProjectId(created.id!)
      setCreatedKey(`project:${created.id}`)
      setSelection({ type: "project", id: created.id! })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("common.error"))
    }
  }

  async function handleCreateMilestone() {
    try {
      const projectId = await ensureProjectId()
      writeLastProjectId(projectId)
      const created = await createMilestone.mutateAsync({ projectId, name: "" })
      setCreatedKey(`milestone:${created.id}`)
      setSelection({ type: "milestone", id: created.id! })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("common.error"))
    }
  }

  async function handleCreateTask() {
    try {
      const projectId = await ensureProjectId()
      writeLastProjectId(projectId)
      const created = await createTask.mutateAsync({
        projectId,
        milestoneId: contextMilestoneId,
        name: null,
        description: null,
        categoryId: null,
        storyMinutes: null,
        deadlineDate: null,
        completedAt: null,
      })
      setCreatedKey(`task:${created.id}`)
      setSelection({ type: "task", id: created.id! })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("common.error"))
    }
  }

  const handleNodeClick = useCallback((node: ProjectGraphNode) => {
    setCreatedKey(null)
    setSelection({ type: node.type, id: node.entityId })
    writeLastProjectId(node.projectId)
  }, [])

  const creating =
    createProject.isPending || createMilestone.isPending || createTask.isPending

  return (
    <div className="relative flex min-h-0 flex-1">
      <div className="graph-page relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[3] flex items-start justify-between gap-2 p-3">
          <div className="pointer-events-auto flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              className="bg-chart-2 text-background hover:bg-chart-2/80"
              disabled={creating}
              onClick={() => void handleCreateProject()}
            >
              <PlusIcon data-icon="inline-start" />
              {t("projects.createProject")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="toolbar"
              disabled={creating}
              onClick={() => void handleCreateMilestone()}
            >
              <FlagIcon data-icon="inline-start" />
              {t("projects.createMilestone")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="toolbar"
              disabled={creating}
              onClick={() => void handleCreateTask()}
            >
              <PlusIcon data-icon="inline-start" />
              {t("tasks.create")}
            </Button>
          </div>
          <div className="pointer-events-auto">
            <GraphSettings
              physics={physics}
              onChange={handlePhysicsChange}
              onReplayReveal={() => setReplayNonce((value) => value + 1)}
            />
          </div>
        </div>

        <div
          className="pointer-events-none absolute bottom-4 left-4 z-[3] rounded-lg border border-border bg-popover px-2.5 py-1.5 text-xs text-muted-foreground tabular-nums"
          aria-live="polite"
        >
          {t("projects.nodeCount", { count: graph.nodes.length })}
        </div>

        {loading ? (
          <div className="flex flex-1 items-center justify-center">
            <Spinner className="size-6" />
          </div>
        ) : null}

        {failed ? (
          <Alert
            variant="destructive"
            className="absolute top-16 left-1/2 z-[3] w-auto -translate-x-1/2"
          >
            <AlertDescription>{t("common.error")}</AlertDescription>
          </Alert>
        ) : null}

        {!loading && !failed && projects.length === 0 ? (
          <Empty className="flex-1">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FolderKanbanIcon />
              </EmptyMedia>
              <EmptyTitle>{t("projects.emptyTitle")}</EmptyTitle>
              <EmptyDescription>
                {t("projects.emptyDescription")}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : null}

        {!loading && !failed && projects.length > 0 ? (
          <ProjectGraph
            data={graph}
            seedPositions={seedPositions}
            physics={physics}
            selectedId={selectedNodeId}
            replayNonce={replayNonce}
            onNodeClick={handleNodeClick}
          />
        ) : null}
      </div>

      {selection?.type === "project" ? (
        <ProjectPanel
          projectId={selection.id}
          focusName={createdKey === `project:${selection.id}`}
          onClose={closePanel}
        />
      ) : null}
      {selection?.type === "milestone" ? (
        <MilestonePanel
          milestoneId={selection.id}
          focusName={createdKey === `milestone:${selection.id}`}
          onClose={closePanel}
        />
      ) : null}
      {selection?.type === "task" ? (
        <TaskPanel
          taskId={selection.id}
          focusName={createdKey === `task:${selection.id}`}
          onToggle={completion.toggle}
          onClose={closePanel}
        />
      ) : null}
    </div>
  )
}
