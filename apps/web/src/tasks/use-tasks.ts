import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query"
import { toast } from "sonner"

import { toApiError, unwrap } from "@/api/api-error"
import { api } from "@/api/client"
import type { components } from "@/api/schema"
import { sprintKeys } from "@/sprints/use-sprints"

export type Task = components["schemas"]["TaskDto"]
export type Project = components["schemas"]["ProjectDto"]
export type Milestone = components["schemas"]["MilestoneDto"]
export type TaskRequest = components["schemas"]["TaskRequest"]
export type TaskImportReport = components["schemas"]["TaskImportReportDto"]
type TaskPage = components["schemas"]["TaskDtoCursorPage"]

export type TaskStatus = "notStarted" | "started" | "done"
export type TaskPatch = Partial<Omit<TaskRequest, "projectId">> & { projectId?: string }

/** A set of tasks that is loaded completely (a sprint, the backlog, …). */
export type TaskQuery = {
  from?: string
  to?: string
  backlog?: boolean
  completed?: boolean
}

export type TaskFilters = {
  projectIds: string[]
  milestoneIds: string[]
  statuses: TaskStatus[]
  backlog: boolean
}

export type ProjectInput = {
  name: string
  color: string
  description: string | null
  categoryId: string | null
}

const PAGE_SIZE = 100
const LIST_PAGE_SIZE = 50

/** Length of the "done" effect; a refetch waits for it, so a finished task does not vanish at once. */
export const COMPLETION_MS = 1100

export const taskKeys = {
  all: ["tasks"] as const,
  lists: ["tasks", "list"] as const,
  list: (query: TaskQuery) => ["tasks", "list", query] as const,
  pages: ["tasks", "pages"] as const,
  page: (filters: TaskFilters) => ["tasks", "pages", filters] as const,
  details: ["tasks", "detail"] as const,
  detail: (id: string) => ["tasks", "detail", id] as const,
  projects: ["tasks", "projects"] as const,
  milestones: ["tasks", "milestones"] as const,
  update: ["tasks", "update"] as const,
}

function toTaskRequest(task: Task, patch: TaskPatch): TaskRequest {
  return {
    projectId: task.projectId,
    milestoneId: task.milestoneId ?? null,
    name: task.name ?? null,
    description: task.description ?? null,
    categoryId: task.categoryId ?? null,
    storyMinutes: task.storyMinutes ?? null,
    deadlineDate: task.deadlineDate ?? null,
    completedAt: task.completedAt ?? null,
    ...patch,
  }
}

function showError(error: Error) {
  toast.error(error.message)
}

async function fetchTasks(query: TaskQuery, signal: AbortSignal) {
  const items: Task[] = []
  let cursor: string | undefined

  do {
    const page: TaskPage = await unwrap(
      api.GET("/api/tasks", {
        signal,
        params: {
          query: {
            cursor,
            limit: PAGE_SIZE,
            sort: "deadlineDate",
            "filter[from]": query.from,
            "filter[to]": query.to,
            "filter[backlog]": query.backlog,
            "filter[completed]": query.completed,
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

export function useTaskList(query: TaskQuery, enabled = true) {
  return useQuery({
    queryKey: taskKeys.list(query),
    queryFn: ({ signal }) => fetchTasks(query, signal),
    enabled,
    placeholderData: keepPreviousData,
  })
}

function toFilterQuery(filters: TaskFilters) {
  return {
    "filter[projectIds]": filters.projectIds.length > 0 ? filters.projectIds : undefined,
    "filter[milestoneIds]": filters.milestoneIds.length > 0 ? filters.milestoneIds : undefined,
    "filter[statuses]": filters.statuses.length > 0 ? filters.statuses : undefined,
    "filter[backlog]": filters.backlog ? true : undefined,
  }
}

export function useTaskPages(filters: TaskFilters) {
  return useInfiniteQuery({
    queryKey: taskKeys.page(filters),
    placeholderData: keepPreviousData,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      unwrap(
        api.GET("/api/tasks", {
          signal,
          params: {
            query: {
              cursor: pageParam,
              limit: LIST_PAGE_SIZE,
              sort: "-createdAt",
              ...toFilterQuery(filters),
            },
          },
        })
      ),
    getNextPageParam: (page) => (page.hasMore ? (page.nextCursor ?? undefined) : undefined),
    select: (data) => data.pages.flatMap((page) => page.items ?? []),
  })
}

/** The newest loaded version of the task. */
export function findCachedTask(queryClient: QueryClient, id: string) {
  const detail = queryClient.getQueryData<Task>(taskKeys.detail(id))
  if (detail) {
    return detail
  }

  for (const [, items] of queryClient.getQueriesData<Task[]>({ queryKey: taskKeys.lists })) {
    const found = items?.find((item) => item.id === id)
    if (found) {
      return found
    }
  }

  for (const [, data] of queryClient.getQueriesData<InfiniteData<TaskPage>>({
    queryKey: taskKeys.pages,
  })) {
    for (const page of data?.pages ?? []) {
      const found = page.items?.find((item) => item.id === id)
      if (found) {
        return found
      }
    }
  }

  return undefined
}

export function useTask(id: string | null) {
  const queryClient = useQueryClient()

  return useQuery<Task>({
    queryKey: taskKeys.detail(id ?? ""),
    queryFn: ({ signal }) =>
      unwrap(api.GET("/api/tasks/{id}", { signal, params: { path: { id: id! } } })),
    enabled: id !== null,
    placeholderData: id ? findCachedTask(queryClient, id) : undefined,
  })
}

export function useProjects() {
  return useQuery({ queryKey: taskKeys.projects, queryFn: fetchAllProjects })
}

export function useMilestones() {
  return useQuery({ queryKey: taskKeys.milestones, queryFn: fetchAllMilestones })
}

function matchesQuery(query: TaskQuery, task: Task) {
  const date = task.deadlineDate ?? null

  if (query.completed !== undefined && query.completed !== Boolean(task.completedAt)) {
    return false
  }
  if (query.backlog !== undefined && query.backlog !== (date === null)) {
    return false
  }
  if (query.from && (date === null || date < query.from)) {
    return false
  }

  return !(query.to && (date === null || date > query.to))
}

/**
 * Applies an unsaved version of the task everywhere, moving it between the loaded sets of tasks.
 * A task that was just completed stays where it is until the next refetch.
 */
function patchTaskCaches(queryClient: QueryClient, task: Task, justCompleted: boolean) {
  for (const [key, items] of queryClient.getQueriesData<Task[]>({ queryKey: taskKeys.lists })) {
    if (!items) {
      continue
    }

    const known = items.some((item) => item.id === task.id)
    const fits = matchesQuery(key[2] as TaskQuery, task)
    if (known && (fits || justCompleted)) {
      queryClient.setQueryData<Task[]>(
        key,
        items.map((item) => (item.id === task.id ? task : item))
      )
    } else if (known) {
      queryClient.setQueryData<Task[]>(
        key,
        items.filter((item) => item.id !== task.id)
      )
    } else if (fits) {
      queryClient.setQueryData<Task[]>(key, [...items, task])
    }
  }

  queryClient.setQueriesData<InfiniteData<TaskPage>>({ queryKey: taskKeys.pages }, (data) =>
    data
      ? {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            items: page.items?.map((item) => (item.id === task.id ? task : item)),
          })),
        }
      : data
  )
  queryClient.setQueryData<Task>(taskKeys.detail(task.id!), (current) => (current ? task : current))
}

export function invalidateTaskData(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: taskKeys.all }),
    queryClient.invalidateQueries({ queryKey: sprintKeys.allMetrics }),
  ])
}

export function useCreateTask() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (body: TaskRequest) => unwrap(api.POST("/api/tasks", { body })),
    onError: showError,
    onSuccess: (created) => {
      queryClient.setQueryData(taskKeys.detail(created.id!), created)
      void invalidateTaskData(queryClient)
    },
  })
}

/** Saves a change of a task. The change is visible at once; requests run one after another. */
export function useUpdateTask() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationKey: taskKeys.update,
    scope: { id: "tasks" },
    mutationFn: ({ task, patch }: { task: Task; patch: TaskPatch }) =>
      unwrap(
        api.PUT("/api/tasks/{id}", {
          params: { path: { id: task.id! } },
          body: toTaskRequest(task, patch),
        })
      ),
    onMutate: async ({ task, patch }) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: taskKeys.lists }),
        queryClient.cancelQueries({ queryKey: taskKeys.pages }),
        queryClient.cancelQueries({ queryKey: taskKeys.details }),
      ])
      patchTaskCaches(queryClient, { ...task, ...patch }, Boolean(patch.completedAt))
    },
    onError: showError,
    onSettled: (_data, error, { patch }) => {
      const refresh = () => {
        if (queryClient.isMutating({ mutationKey: taskKeys.update }) === 0) {
          void invalidateTaskData(queryClient)
        }
      }
      setTimeout(refresh, !error && patch.completedAt ? COMPLETION_MS : 0)
    },
  })
}

export function useDeleteTask() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => unwrap(api.DELETE("/api/tasks/{id}", { params: { path: { id } } })),
    onError: showError,
    onSuccess: () => invalidateTaskData(queryClient),
  })
}

export function useCreateProject() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (body: ProjectInput) => unwrap(api.POST("/api/projects", { body })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: taskKeys.projects }),
  })
}

export function useUpdateProject() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, ...body }: ProjectInput & { id: string }) =>
      unwrap(api.PUT("/api/projects/{id}", { params: { path: { id } }, body })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: taskKeys.projects }),
  })
}

export function useDeleteProject() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE("/api/projects/{id}", { params: { path: { id } } })),
    onSuccess: () => invalidateTaskData(queryClient),
  })
}

export function useCreateMilestone() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (variables: { projectId: string; name: string }) =>
      unwrap(api.POST("/api/milestones", { body: { ...variables, description: null } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: taskKeys.milestones }),
  })
}

export function useUpdateMilestone() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      id,
      ...body
    }: {
      id: string
      projectId: string
      name: string
      description: string | null
    }) => unwrap(api.PUT("/api/milestones/{id}", { params: { path: { id } }, body })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: taskKeys.milestones }),
  })
}

export function useDeleteMilestone() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE("/api/milestones/{id}", { params: { path: { id } } })),
    onSuccess: () => invalidateTaskData(queryClient),
  })
}

export function useImportTasks() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ file, dryRun }: { file: File; dryRun: boolean }) => {
      const body = new FormData()
      body.append("file", file)

      const response = await fetch(`/api/tasks/import?dryRun=${dryRun}`, { method: "POST", body })
      const payload: unknown = await response.json().catch(() => null)
      if (!response.ok) {
        throw toApiError(response.status, payload)
      }

      return payload as TaskImportReport
    },
    onSuccess: async (report) => {
      if (report.committed) {
        await Promise.all([
          invalidateTaskData(queryClient),
          queryClient.invalidateQueries({ queryKey: ["stats", "categories"] }),
        ])
      }
    },
  })
}

export async function downloadTasksCsv(scope: "filtered" | "all", filters: TaskFilters) {
  const params = new URLSearchParams({ scope })
  if (scope === "filtered") {
    for (const [name, value] of Object.entries(toFilterQuery(filters))) {
      for (const item of Array.isArray(value) ? value : [value]) {
        if (item !== undefined) {
          params.append(name, String(item))
        }
      }
    }
  }

  const response = await fetch(`/api/tasks/export?${params}`)
  if (!response.ok) {
    throw toApiError(response.status, await response.json().catch(() => null))
  }

  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement("a")
  link.href = url
  link.download = "tasks.csv"
  link.click()
  URL.revokeObjectURL(url)
}
