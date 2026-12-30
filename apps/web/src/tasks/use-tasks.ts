import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { unwrap } from "@/api/api-error"
import { api } from "@/api/client"
import type { components } from "@/api/schema"

export type Task = components["schemas"]["TaskDto"]
export type Project = components["schemas"]["ProjectDto"]
export type Milestone = components["schemas"]["MilestoneDto"]
export type TaskRequest = components["schemas"]["TaskRequest"]

const PAGE_SIZE = 100

export const taskKeys = {
  all: ["tasks"] as const,
  sprint: (from: string, to: string) => ["tasks", "sprint", from, to] as const,
  backlog: ["tasks", "backlog"] as const,
  projects: ["tasks", "projects"] as const,
  milestones: ["tasks", "milestones"] as const,
}

export function toTaskRequest(task: Task, patch: Partial<TaskRequest> = {}): TaskRequest {
  return {
    projectId: patch.projectId ?? task.projectId,
    milestoneId: patch.milestoneId !== undefined ? patch.milestoneId : (task.milestoneId ?? null),
    name: patch.name !== undefined ? patch.name : (task.name ?? null),
    description: patch.description !== undefined ? patch.description : (task.description ?? null),
    categoryId: patch.categoryId !== undefined ? patch.categoryId : (task.categoryId ?? null),
    storyMinutes: patch.storyMinutes !== undefined ? patch.storyMinutes : (task.storyMinutes ?? null),
    deadlineDate: patch.deadlineDate !== undefined ? patch.deadlineDate : (task.deadlineDate ?? null),
    completedAt: patch.completedAt !== undefined ? patch.completedAt : (task.completedAt ?? null),
  }
}

async function fetchAllTasks(
  query: {
    "filter[from]"?: string
    "filter[to]"?: string
    "filter[backlog]"?: boolean
    "filter[completed]"?: boolean
  },
  signal?: AbortSignal
) {
  const items: Task[] = []
  let cursor: string | undefined

  do {
    const page = await unwrap(
      api.GET("/api/tasks", {
        signal,
        params: {
          query: {
            cursor,
            limit: PAGE_SIZE,
            sort: "deadlineDate",
            ...query,
          },
        },
      })
    )
    items.push(...(page.items ?? []))
    cursor = page.hasMore ? (page.nextCursor ?? undefined) : undefined
  } while (cursor)

  return items
}

async function fetchAllProjects() {
  const items: Project[] = []
  let cursor: string | undefined

  do {
    const page = await unwrap(
      api.GET("/api/projects", {
        params: { query: { cursor, limit: PAGE_SIZE, sort: "name" } },
      })
    )
    items.push(...(page.items ?? []))
    cursor = page.hasMore ? (page.nextCursor ?? undefined) : undefined
  } while (cursor)

  return items
}

async function fetchAllMilestones() {
  const items: Milestone[] = []
  let cursor: string | undefined

  do {
    const page = await unwrap(
      api.GET("/api/milestones", {
        params: { query: { cursor, limit: PAGE_SIZE, sort: "-order" } },
      })
    )
    items.push(...(page.items ?? []))
    cursor = page.hasMore ? (page.nextCursor ?? undefined) : undefined
  } while (cursor)

  return items
}

export function useSprintTasks(from: string, to: string, enabled = true) {
  return useQuery({
    queryKey: taskKeys.sprint(from, to),
    queryFn: ({ signal }) => fetchAllTasks({ "filter[from]": from, "filter[to]": to }, signal),
    enabled,
  })
}

export function useBacklogTasks(enabled = true) {
  return useQuery({
    queryKey: taskKeys.backlog,
    queryFn: ({ signal }) =>
      fetchAllTasks({ "filter[backlog]": true, "filter[completed]": false }, signal),
    enabled,
  })
}

export function useProjects() {
  return useQuery({
    queryKey: taskKeys.projects,
    queryFn: fetchAllProjects,
  })
}

export function useMilestones() {
  return useQuery({
    queryKey: taskKeys.milestones,
    queryFn: fetchAllMilestones,
  })
}

function useInvalidateTasks() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: taskKeys.all })
}

export function useCreateTask() {
  const invalidate = useInvalidateTasks()

  return useMutation({
    mutationFn: (body: TaskRequest) => unwrap(api.POST("/api/tasks", { body })),
    onSuccess: invalidate,
  })
}

export function useUpdateTask() {
  const invalidate = useInvalidateTasks()

  return useMutation({
    mutationFn: (variables: { id: string; body: TaskRequest }) =>
      unwrap(
        api.PUT("/api/tasks/{id}", {
          params: { path: { id: variables.id } },
          body: variables.body,
        })
      ),
    onSuccess: invalidate,
  })
}

export function useDeleteTask() {
  const invalidate = useInvalidateTasks()

  return useMutation({
    mutationFn: (id: string) => unwrap(api.DELETE("/api/tasks/{id}", { params: { path: { id } } })),
    onSuccess: invalidate,
  })
}

export function useCreateProject() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (variables: { name: string; color: string }) =>
      unwrap(
        api.POST("/api/projects", {
          body: {
            name: variables.name,
            color: variables.color,
            description: null,
            categoryId: null,
          },
        })
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: taskKeys.projects }),
  })
}

export function useCreateMilestone() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (variables: { projectId: string; name: string }) =>
      unwrap(
        api.POST("/api/milestones", {
          body: {
            projectId: variables.projectId,
            name: variables.name,
            description: null,
          },
        })
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: taskKeys.milestones }),
  })
}
