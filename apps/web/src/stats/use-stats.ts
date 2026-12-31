import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
  type UseQueryResult,
} from "@tanstack/react-query"

import { toApiError, unwrap } from "@/api/api-error"
import { api } from "@/api/client"
import type { components } from "@/api/schema"
import type { ResolvedStatFilters } from "@/stats/stat-filters"
import { overlapsPeriod, shiftDate } from "@/stats/stat-time"
import { invalidateTaskData } from "@/tasks/use-tasks"

export type Stat = components["schemas"]["StatDto"]
export type StatCategory = components["schemas"]["StatCategoryDto"]
export type StatsSummary = components["schemas"]["StatsSummaryDto"]
export type StatImportReport = components["schemas"]["StatImportReportDto"]
type StatPage = components["schemas"]["StatDtoCursorPage"]

export type StatInput = {
  name: string | null
  description: string | null
  categoryId: string | null
  startAt: string
  durationMinutes: number
  taskId: string | null
}
export type StatCategoryInput = {
  name: string
  color: string
  multiplier: number
}

const PAGE_SIZE = 50
const RANGE_PAGE_SIZE = 100
const REFERENCE_PAGE_SIZE = 100

export const statKeys = {
  all: ["stats"] as const,
  categories: ["stats", "categories"] as const,
  lists: ["stats", "list"] as const,
  list: (filters: ResolvedStatFilters) => ["stats", "list", filters] as const,
  ranges: ["stats", "range"] as const,
  range: (from: string, to: string) => ["stats", "range", from, to] as const,
  summaries: ["stats", "summary"] as const,
  summary: (filters: ResolvedStatFilters) => ["stats", "summary", filters] as const,
  count: ["stats", "count"] as const,
}

function sortByUsage(items: StatCategory[]) {
  return items.toSorted(
    (a, b) =>
      (b.usageCount ?? 0) - (a.usageCount ?? 0) || (a.name ?? "").localeCompare(b.name ?? "")
  )
}

async function fetchAllCategories() {
  const items: StatCategory[] = []
  let cursor: string | undefined

  do {
    const page = await unwrap(
      api.GET("/api/stat-categories", {
        params: { query: { cursor, limit: REFERENCE_PAGE_SIZE } },
      })
    )
    items.push(...(page.items ?? []))
    cursor = page.hasMore ? (page.nextCursor ?? undefined) : undefined
  } while (cursor)

  return sortByUsage(items)
}

export function useStatCategories() {
  return useQuery({
    queryKey: statKeys.categories,
    queryFn: fetchAllCategories,
  })
}

function toFilterQuery(filters: ResolvedStatFilters) {
  return {
    from: filters.period.from,
    to: filters.period.to,
    categoryIds: filters.categoryIds.length > 0 ? filters.categoryIds : undefined,
    uncategorized: filters.uncategorized ? true : undefined,
  }
}

export function useStats(filters: ResolvedStatFilters, enabled: boolean) {
  const query = toFilterQuery(filters)

  return useInfiniteQuery({
    queryKey: statKeys.list(filters),
    enabled,
    placeholderData: keepPreviousData,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      unwrap(
        api.GET("/api/stats", {
          signal,
          params: {
            query: {
              cursor: pageParam,
              limit: PAGE_SIZE,
              sort: "-startAt",
              "filter[from]": query.from,
              "filter[to]": query.to,
              "filter[categoryIds]": query.categoryIds,
              "filter[uncategorized]": query.uncategorized,
            },
          },
        })
      ),
    getNextPageParam: (page) => (page.hasMore ? (page.nextCursor ?? undefined) : undefined),
    select: (data) => data.pages.flatMap((page) => page.items ?? []),
  })
}

async function fetchRange(from: string, to: string, signal: AbortSignal) {
  const items: Stat[] = []
  let cursor: string | undefined

  do {
    const page: StatPage = await unwrap(
      api.GET("/api/stats", {
        signal,
        params: {
          query: {
            cursor,
            limit: RANGE_PAGE_SIZE,
            sort: "startAt",
            "filter[from]": from,
            "filter[to]": to,
          },
        },
      })
    )
    items.push(...(page.items ?? []))
    cursor = page.hasMore ? (page.nextCursor ?? undefined) : undefined
  } while (cursor)

  return items
}

/** Loads every event overlapping [from, to] (all pages). The signal cancels the remaining pages. */
export function useStatsRange(from: string, to: string) {
  return useQuery({
    queryKey: statKeys.range(from, to),
    queryFn: ({ signal }) => fetchRange(from, to, signal),
  })
}

function mergeWeeks(results: UseQueryResult<Stat[]>[]) {
  const byId = new Map<string, Stat>()
  let isError = false

  for (const result of results) {
    isError = isError || result.isError
    for (const stat of result.data ?? []) {
      byId.set(stat.id!, stat)
    }
  }

  return { stats: [...byId.values()], isError }
}

/** Loads the weeks starting at the given Mondays, one cached query per week; events are deduplicated. */
export function useStatsWeeks(weekStarts: string[]) {
  return useQueries({
    queries: weekStarts.map((from) => {
      const to = shiftDate(from, 6)
      return {
        queryKey: statKeys.range(from, to),
        queryFn: ({ signal }: { signal: AbortSignal }) => fetchRange(from, to, signal),
      }
    }),
    combine: mergeWeeks,
  })
}

export function useStatsSummary(filters: ResolvedStatFilters, enabled: boolean) {
  return useQuery({
    queryKey: statKeys.summary(filters),
    enabled,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) =>
      unwrap(
        api.GET("/api/stats/summary", {
          signal,
          params: { query: toFilterQuery(filters) },
        })
      ),
  })
}

export function useStatsCount(enabled = true) {
  return useQuery({
    queryKey: statKeys.count,
    enabled,
    queryFn: async () => (await unwrap(api.GET("/api/stats/count"))).count ?? 0,
  })
}

export function invalidateStatData(queryClient: QueryClient) {
  // Events decide whether a task is started and how much time it took.
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: statKeys.all }),
    invalidateTaskData(queryClient),
  ])
}

/** Replaces the event in every cached list and week range with the version returned by the server. */
export function patchStatCaches(queryClient: QueryClient, saved: Stat) {
  queryClient.setQueriesData<InfiniteData<StatPage>>({ queryKey: statKeys.lists }, (data) => {
    if (!data) {
      return data
    }

    return {
      ...data,
      pages: data.pages.map((page) =>
        page.items?.some((item) => item.id === saved.id)
          ? {
              ...page,
              items: page.items.map((item) => (item.id === saved.id ? saved : item)),
            }
          : page
      ),
    }
  })
  queryClient.setQueriesData<Stat[]>({ queryKey: statKeys.ranges }, (items) =>
    items?.some((item) => item.id === saved.id)
      ? items.map((item) => (item.id === saved.id ? saved : item))
      : items
  )
}

function insertIntoRanges(queryClient: QueryClient, created: Stat) {
  for (const [key, items] of queryClient.getQueriesData<Stat[]>({
    queryKey: statKeys.ranges,
  })) {
    const [, , from, to] = key as readonly [string, string, string, string]
    if (
      !items ||
      items.some((item) => item.id === created.id) ||
      !overlapsPeriod(created.startAt!, created.durationMinutes!, from, to)
    ) {
      continue
    }

    queryClient.setQueryData<Stat[]>(
      key,
      [...items, created].toSorted((a, b) => a.startAt!.localeCompare(b.startAt!))
    )
  }
}

function removeFromCaches(queryClient: QueryClient, id: string) {
  queryClient.setQueriesData<InfiniteData<StatPage>>({ queryKey: statKeys.lists }, (data) =>
    data
      ? {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            items: page.items?.filter((item) => item.id !== id),
          })),
        }
      : data
  )
  queryClient.setQueriesData<Stat[]>({ queryKey: statKeys.ranges }, (items) =>
    items?.filter((item) => item.id !== id)
  )
}

export function useCreateStat() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: StatInput) => unwrap(api.POST("/api/stats", { body: input })),
    onSuccess: (created) => {
      insertIntoRanges(queryClient, created)
      void invalidateStatData(queryClient)
    },
  })
}

export function useDeleteStat() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => unwrap(api.DELETE("/api/stats/{id}", { params: { path: { id } } })),
    onSuccess: (_, id) => {
      removeFromCaches(queryClient, id)
      void invalidateStatData(queryClient)
    },
  })
}

export function useCreateStatCategory() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: StatCategoryInput) =>
      unwrap(api.POST("/api/stat-categories", { body: input })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: statKeys.categories }),
  })
}

export function useUpdateStatCategory() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, ...input }: StatCategoryInput & { id: string }) =>
      unwrap(
        api.PUT("/api/stat-categories/{id}", {
          params: { path: { id } },
          body: input,
        })
      ),
    // A new multiplier changes the points of every event in the category.
    onSuccess: () => invalidateStatData(queryClient),
  })
}

export function useDeleteStatCategory() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE("/api/stat-categories/{id}", { params: { path: { id } } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: statKeys.categories }),
  })
}

export function useImportStats() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ file, dryRun }: { file: File; dryRun: boolean }) => {
      const body = new FormData()
      body.append("file", file)

      const response = await fetch(`/api/stats/import?dryRun=${dryRun}`, {
        method: "POST",
        body,
      })
      const payload: unknown = await response.json().catch(() => null)
      if (!response.ok) {
        throw toApiError(response.status, payload)
      }

      return payload as StatImportReport
    },
    onSuccess: (report) => (report.committed ? invalidateStatData(queryClient) : undefined),
  })
}

export function useDeleteAllStats() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (confirmation: string) =>
      unwrap(api.POST("/api/stats/delete-all", { body: { confirmation } })),
    onSuccess: () => invalidateStatData(queryClient),
  })
}

export async function downloadStatsCsv(scope: "filtered" | "all", filters?: ResolvedStatFilters) {
  const params = new URLSearchParams({ scope })
  if (scope === "filtered" && filters) {
    const query = toFilterQuery(filters)
    if (query.from) {
      params.set("from", query.from)
    }
    if (query.to) {
      params.set("to", query.to)
    }
    for (const id of query.categoryIds ?? []) {
      params.append("categoryIds", id)
    }
    if (query.uncategorized) {
      params.set("uncategorized", "true")
    }
  }

  const response = await fetch(`/api/stats/export?${params}`)
  if (!response.ok) {
    throw toApiError(response.status, await response.json().catch(() => null))
  }

  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement("a")
  link.href = url
  link.download = "stats.csv"
  link.click()
  URL.revokeObjectURL(url)
}
