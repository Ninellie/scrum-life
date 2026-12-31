import { NEUTRAL_COLOR } from "@/lib/category-colors"
import type { GraphNodePosition } from "@/projects/graph-layout-storage"
import { compareNodesByRevealOrder } from "@/projects/graph-reveal"
import { projectColor } from "@/tasks/task-utils"
import type { Milestone, Project, Task } from "@/tasks/use-tasks"

export type GraphNodeType = "project" | "milestone" | "task"
export type GraphLinkKind = "chain" | "task"

export type ProjectGraphNode = {
  id: string
  type: GraphNodeType
  entityId: string
  projectId: string
  label: string
  color: string
  degree: number
  done: boolean
  x?: number
  y?: number
  fx?: number
  fy?: number
}

export type ProjectGraphLink = {
  source: string
  target: string
  kind: GraphLinkKind
}

export type ProjectGraphData = {
  nodes: ProjectGraphNode[]
  links: ProjectGraphLink[]
}

const PROJECT_ROW = 340
const CHAIN_STEP = 170
const TASK_RING = 52

export function projectNodeId(id: string) {
  return `project:${id}`
}

export function milestoneNodeId(id: string) {
  return `milestone:${id}`
}

export function taskNodeId(id: string) {
  return `task:${id}`
}

export function parseGraphNodeId(
  nodeId: string
): { type: GraphNodeType; entityId: string } | null {
  const separator = nodeId.indexOf(":")
  if (separator <= 0) {
    return null
  }
  const type = nodeId.slice(0, separator)
  const entityId = nodeId.slice(separator + 1)
  if (
    (type !== "project" && type !== "milestone" && type !== "task") ||
    !entityId
  ) {
    return null
  }
  return { type, entityId }
}

function taskLabel(task: Task, untitled: string) {
  return task.name?.trim() || untitled
}

function milestoneLabel(milestone: Milestone, untitled: string) {
  return milestone.name?.trim() || untitled
}

function buildDegreeById(links: ProjectGraphLink[]): Map<string, number> {
  const degreeById = new Map<string, number>()
  for (const link of links) {
    degreeById.set(link.source, (degreeById.get(link.source) ?? 0) + 1)
    degreeById.set(link.target, (degreeById.get(link.target) ?? 0) + 1)
  }
  return degreeById
}

function seedTaskPosition(
  parent: GraphNodePosition,
  index: number,
  total: number
): GraphNodePosition {
  const angle =
    total <= 1 ? Math.PI / 2 : (index / total) * Math.PI * 2 - Math.PI / 2
  const radius = TASK_RING + Math.max(0, total - 6) * 4
  return {
    x: parent.x + Math.cos(angle) * radius,
    y: parent.y + Math.sin(angle) * radius,
  }
}

export function seedGraphPositions(
  projects: Project[],
  milestones: Milestone[],
  tasks: Task[]
): Record<string, GraphNodePosition> {
  const positions: Record<string, GraphNodePosition> = {}
  const orderedProjects = projects.toSorted((left, right) =>
    (left.name ?? "").localeCompare(right.name ?? "")
  )
  const originY = ((orderedProjects.length - 1) * PROJECT_ROW) / 2

  orderedProjects.forEach((project, projectIndex) => {
    const projectId = project.id!
    const y = projectIndex * PROJECT_ROW - originY

    const projectMilestones = milestones
      .filter((milestone) => milestone.projectId === projectId)
      .toSorted(
        (left, right) =>
          (left.order ?? 0) - (right.order ?? 0) ||
          left.id!.localeCompare(right.id!)
      )

    const startX = -(projectMilestones.length * CHAIN_STEP) / 2
    const projectPosition = { x: startX, y }
    positions[projectNodeId(projectId)] = projectPosition

    projectMilestones.forEach((milestone, milestoneIndex) => {
      positions[milestoneNodeId(milestone.id!)] = {
        x: startX + (milestoneIndex + 1) * CHAIN_STEP,
        y,
      }
    })

    const projectTasks = tasks.filter((task) => task.projectId === projectId)
    const tasksByParent = new Map<string, Task[]>()
    for (const task of projectTasks) {
      const parentId =
        task.milestoneId && positions[milestoneNodeId(task.milestoneId)]
          ? milestoneNodeId(task.milestoneId)
          : projectNodeId(projectId)
      const group = tasksByParent.get(parentId)
      if (group) {
        group.push(task)
      } else {
        tasksByParent.set(parentId, [task])
      }
    }

    for (const [parentId, group] of tasksByParent) {
      const parent = positions[parentId] ?? projectPosition
      group.forEach((task, index) => {
        positions[taskNodeId(task.id!)] = seedTaskPosition(
          parent,
          index,
          group.length
        )
      })
    }
  })

  return positions
}

export function buildProjectGraph(
  projects: Project[],
  milestones: Milestone[],
  tasks: Task[],
  labels: { untitledTask: string; untitledMilestone: string }
): ProjectGraphData {
  const projectById = new Map(projects.map((project) => [project.id!, project]))
  const milestoneById = new Map(
    milestones.map((milestone) => [milestone.id!, milestone])
  )
  const links: ProjectGraphLink[] = []

  for (const project of projects) {
    const projectId = project.id!
    const chain = milestones
      .filter((milestone) => milestone.projectId === projectId)
      .toSorted(
        (left, right) =>
          (left.order ?? 0) - (right.order ?? 0) ||
          left.id!.localeCompare(right.id!)
      )

    if (chain.length > 0) {
      links.push({
        source: projectNodeId(projectId),
        target: milestoneNodeId(chain[0].id!),
        kind: "chain",
      })
      for (let index = 0; index < chain.length - 1; index++) {
        links.push({
          source: milestoneNodeId(chain[index].id!),
          target: milestoneNodeId(chain[index + 1].id!),
          kind: "chain",
        })
      }
    }
  }

  for (const task of tasks) {
    const projectId = task.projectId
    if (!projectId || !projectById.has(projectId)) {
      continue
    }
    const milestone = task.milestoneId
      ? milestoneById.get(task.milestoneId)
      : undefined
    const parentId =
      milestone && milestone.projectId === projectId
        ? milestoneNodeId(milestone.id!)
        : projectNodeId(projectId)
    links.push({
      source: parentId,
      target: taskNodeId(task.id!),
      kind: "task",
    })
  }

  const degreeById = buildDegreeById(links)
  const nodes: ProjectGraphNode[] = []

  for (const project of projects) {
    const id = projectNodeId(project.id!)
    nodes.push({
      id,
      type: "project",
      entityId: project.id!,
      projectId: project.id!,
      label: project.name ?? "",
      color: projectColor(project),
      degree: degreeById.get(id) ?? 0,
      done: false,
    })
  }

  for (const milestone of milestones) {
    const project = projectById.get(milestone.projectId!)
    if (!project) {
      continue
    }
    const id = milestoneNodeId(milestone.id!)
    nodes.push({
      id,
      type: "milestone",
      entityId: milestone.id!,
      projectId: milestone.projectId!,
      label: milestoneLabel(milestone, labels.untitledMilestone),
      color: projectColor(project),
      degree: degreeById.get(id) ?? 0,
      done: false,
    })
  }

  for (const task of tasks) {
    const project = task.projectId ? projectById.get(task.projectId) : undefined
    if (!project) {
      continue
    }
    const id = taskNodeId(task.id!)
    nodes.push({
      id,
      type: "task",
      entityId: task.id!,
      projectId: task.projectId!,
      label: taskLabel(task, labels.untitledTask),
      color: projectColor(project) || NEUTRAL_COLOR,
      degree: degreeById.get(id) ?? 0,
      done: Boolean(task.completedAt),
    })
  }

  nodes.sort(compareNodesByRevealOrder)
  return { nodes, links }
}

export function nextProjectName(projects: Project[], base: string) {
  const names = new Set(
    projects.map((project) => (project.name ?? "").toLowerCase())
  )
  if (!names.has(base.toLowerCase())) {
    return base
  }
  let index = 2
  while (names.has(`${base} ${index}`.toLowerCase())) {
    index += 1
  }
  return `${base} ${index}`
}
