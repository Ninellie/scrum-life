import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { ApiError, unwrap } from "@/api/api-error"
import { api } from "@/api/client"
import type { components } from "@/api/schema"

export type Sprint = components["schemas"]["SprintDto"]
export type SprintMetrics = components["schemas"]["SprintMetricsDto"]
export type SprintDayMetrics = components["schemas"]["SprintDayMetricsDto"]
export type SprintComparison = components["schemas"]["SprintComparisonDto"]

const PAGE_SIZE = 20

export const sprintKeys = {
  all: ["sprints"] as const,
  list: ["sprints", "list"] as const,
  detail: (id: string) => ["sprints", "detail", id] as const,
  relative: (offset: number, date: string) => ["sprints", "relative", offset, date] as const,
  allMetrics: ["sprints", "metrics"] as const,
  metrics: (id: string) => ["sprints", "metrics", id] as const,
  settings: ["settings"] as const,
}

export function useSprintList() {
  return useInfiniteQuery({
    queryKey: sprintKeys.list,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET("/api/sprints", {
          params: {
            query: { cursor: pageParam, limit: PAGE_SIZE, sort: "-startDate" },
          },
        })
      ),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  })
}

async function fetchSprint(id: string, date?: string): Promise<Sprint | null> {
  try {
    if (id === "current") {
      return await unwrap(api.GET("/api/sprints/current", { params: { query: { date } } }))
    }

    return await unwrap(api.GET("/api/sprints/{id}", { params: { path: { id } } }))
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null
    }

    throw error
  }
}

/** `date` (yyyy-MM-dd) picks the sprint covering that local date when `id` is "current". */
export function useSprint(id: string, date?: string, enabled = true) {
  return useQuery({
    queryKey: date ? [...sprintKeys.detail(id), date] : sprintKeys.detail(id),
    queryFn: () => fetchSprint(id, date),
    enabled,
    placeholderData: keepPreviousData,
  })
}

async function fetchRelativeSprint(offset: number, date: string): Promise<Sprint | null> {
  try {
    return await unwrap(
      api.GET("/api/sprints/relative", { params: { query: { offset, date } } })
    )
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null
    }

    throw error
  }
}

export function useRelativeSprint(offset: number, date: string, enabled: boolean) {
  return useQuery({
    queryKey: sprintKeys.relative(offset, date),
    queryFn: () => fetchRelativeSprint(offset, date),
    enabled,
  })
}

/** Day-by-day values of the sprint, of the previous one and of the average earlier sprint. */
export function useSprintMetrics(id: string) {
  return useQuery({
    queryKey: sprintKeys.metrics(id),
    queryFn: ({ signal }) =>
      unwrap(
        api.GET("/api/sprints/{id}/metrics", {
          signal,
          params: {
            path: { id },
            query: { timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone },
          },
        })
      ),
    placeholderData: keepPreviousData,
  })
}

export function useCreateSprint() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => unwrap(api.POST("/api/sprints")),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: sprintKeys.all }),
  })
}

export function useUpdateSprint() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (variables: {
      id: string
      startDate: string
      endDate: string
      plannedBudget?: number
    }) =>
      unwrap(
        api.PUT("/api/sprints/{id}", {
          params: { path: { id: variables.id } },
          body: {
            startDate: variables.startDate,
            endDate: variables.endDate,
            ...(variables.plannedBudget !== undefined
              ? { plannedBudget: variables.plannedBudget }
              : {}),
          },
        })
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: sprintKeys.all }),
  })
}

export function useDeleteSprint() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE("/api/sprints/{id}", { params: { path: { id } } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: sprintKeys.all }),
  })
}

export function useSettings() {
  return useQuery({
    queryKey: sprintKeys.settings,
    queryFn: () => unwrap(api.GET("/api/users/me/settings")),
  })
}

export function useUpdateSettings() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (sprintLengthWeeks: number) =>
      unwrap(api.PUT("/api/users/me/settings", { body: { sprintLengthWeeks } })),
    onSuccess: (settings) => queryClient.setQueryData(sprintKeys.settings, settings),
  })
}
