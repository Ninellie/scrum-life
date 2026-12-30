import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"

import { toApiError, unwrap } from "@/api/api-error"
import { api } from "@/api/client"
import type { components } from "@/api/schema"
import type { TransactionFilters } from "@/budget/filters"

export type Category = components["schemas"]["CategoryDto"]
export type Place = components["schemas"]["PlaceDto"]
export type Transaction = components["schemas"]["TransactionDto"]
export type CategoryType = components["schemas"]["CategoryType"]
export type ImportReport = components["schemas"]["ImportReportDto"]

export type CategoryInput = {
  name: string
  type: CategoryType
  description: string
  color: string
}
export type PlaceInput = { name: string; description: string }
export type TransactionInput = {
  date: string
  amount: number
  name: string
  categoryId: string
  placeId: string | null
  note: string
}

const PAGE_SIZE = 50
const REFERENCE_PAGE_SIZE = 100

export const budgetKeys = {
  all: ["budget"] as const,
  categories: ["budget", "categories"] as const,
  places: ["budget", "places"] as const,
  transactions: (filters: TransactionFilters) => ["budget", "transactions", filters] as const,
  summary: (filters: TransactionFilters) => ["budget", "summary", filters] as const,
  count: ["budget", "count"] as const,
}

function sortByUsage<T extends { name?: string | null; usageCount?: number }>(items: T[]) {
  return items.toSorted(
    (a, b) =>
      (b.usageCount ?? 0) - (a.usageCount ?? 0) || (a.name ?? "").localeCompare(b.name ?? "")
  )
}

async function fetchAllCategories() {
  const items: Category[] = []
  let cursor: string | undefined

  do {
    const page = await unwrap(
      api.GET("/api/categories", { params: { query: { cursor, limit: REFERENCE_PAGE_SIZE } } })
    )
    items.push(...(page.items ?? []))
    cursor = page.hasMore ? (page.nextCursor ?? undefined) : undefined
  } while (cursor)

  return sortByUsage(items)
}

async function fetchAllPlaces() {
  const items: Place[] = []
  let cursor: string | undefined

  do {
    const page = await unwrap(
      api.GET("/api/places", { params: { query: { cursor, limit: REFERENCE_PAGE_SIZE } } })
    )
    items.push(...(page.items ?? []))
    cursor = page.hasMore ? (page.nextCursor ?? undefined) : undefined
  } while (cursor)

  return sortByUsage(items)
}

export function useCategories() {
  return useQuery({ queryKey: budgetKeys.categories, queryFn: fetchAllCategories })
}

export function usePlaces() {
  return useQuery({ queryKey: budgetKeys.places, queryFn: fetchAllPlaces })
}

function toFilterQuery(filters: TransactionFilters) {
  return {
    from: filters.period.from,
    to: filters.period.to,
    type: filters.kind === "all" ? undefined : filters.kind,
    categoryIds: filters.categoryIds.length > 0 ? filters.categoryIds : undefined,
    placeIds: filters.placeIds.length > 0 ? filters.placeIds : undefined,
  }
}

export function useTransactions(filters: TransactionFilters, enabled: boolean) {
  const query = toFilterQuery(filters)

  return useInfiniteQuery({
    queryKey: budgetKeys.transactions(filters),
    enabled,
    placeholderData: keepPreviousData,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET("/api/transactions", {
          params: {
            query: {
              cursor: pageParam,
              limit: PAGE_SIZE,
              sort: "-date",
              "filter[from]": query.from,
              "filter[to]": query.to,
              "filter[type]": query.type,
              "filter[categoryIds]": query.categoryIds,
              "filter[placeIds]": query.placeIds,
            },
          },
        })
      ),
    getNextPageParam: (page) => (page.hasMore ? (page.nextCursor ?? undefined) : undefined),
    select: (data) => data.pages.flatMap((page) => page.items ?? []),
  })
}

export function useBudgetSummary(filters: TransactionFilters, enabled: boolean) {
  return useQuery({
    queryKey: budgetKeys.summary(filters),
    enabled,
    placeholderData: keepPreviousData,
    queryFn: () =>
      unwrap(api.GET("/api/budget/summary", { params: { query: toFilterQuery(filters) } })),
  })
}

export function useSprintBudgetSummary(from: string, to: string, enabled = true) {
  return useQuery({
    queryKey: [...budgetKeys.all, "sprint-summary", from, to] as const,
    enabled,
    queryFn: () =>
      unwrap(api.GET("/api/budget/summary", { params: { query: { from, to } } })),
  })
}
function useInvalidateBudget() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: budgetKeys.all })
}

export function useCreateCategory() {
  const invalidate = useInvalidateBudget()

  return useMutation({
    mutationFn: (input: CategoryInput) => unwrap(api.POST("/api/categories", { body: input })),
    onSuccess: invalidate,
  })
}

export function useUpdateCategory() {
  const invalidate = useInvalidateBudget()

  return useMutation({
    mutationFn: ({ id, ...input }: CategoryInput & { id: string }) =>
      unwrap(api.PUT("/api/categories/{id}", { params: { path: { id } }, body: input })),
    onSuccess: invalidate,
  })
}

export function useDeleteCategory() {
  const invalidate = useInvalidateBudget()

  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE("/api/categories/{id}", { params: { path: { id } } })),
    onSuccess: invalidate,
  })
}

export function useCreatePlace() {
  const invalidate = useInvalidateBudget()

  return useMutation({
    mutationFn: (input: PlaceInput) => unwrap(api.POST("/api/places", { body: input })),
    onSuccess: invalidate,
  })
}

export function useUpdatePlace() {
  const invalidate = useInvalidateBudget()

  return useMutation({
    mutationFn: ({ id, ...input }: PlaceInput & { id: string }) =>
      unwrap(api.PUT("/api/places/{id}", { params: { path: { id } }, body: input })),
    onSuccess: invalidate,
  })
}

export function useDeletePlace() {
  const invalidate = useInvalidateBudget()

  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE("/api/places/{id}", { params: { path: { id } } })),
    onSuccess: invalidate,
  })
}

export function useCreateTransaction() {
  const invalidate = useInvalidateBudget()

  return useMutation({
    mutationFn: (input: TransactionInput) =>
      unwrap(api.POST("/api/transactions", { body: input })),
    onSuccess: invalidate,
  })
}

export function useUpdateTransaction() {
  const invalidate = useInvalidateBudget()

  return useMutation({
    mutationFn: ({ id, ...input }: TransactionInput & { id: string }) =>
      unwrap(api.PUT("/api/transactions/{id}", { params: { path: { id } }, body: input })),
    onSuccess: invalidate,
  })
}

export function useDeleteTransaction() {
  const invalidate = useInvalidateBudget()

  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE("/api/transactions/{id}", { params: { path: { id } } })),
    onSuccess: invalidate,
  })
}
/** Creates a transaction outside of a component; used to undo a deletion after the row is gone. */
export async function restoreTransaction(queryClient: QueryClient, input: TransactionInput) {
  await unwrap(api.POST("/api/transactions", { body: input }))
  await queryClient.invalidateQueries({ queryKey: budgetKeys.all })
}

/** Deletes a transaction outside of a component; used to undo a creation. */
export async function removeTransaction(queryClient: QueryClient, id: string) {
  await unwrap(api.DELETE("/api/transactions/{id}", { params: { path: { id } } }))
  await queryClient.invalidateQueries({ queryKey: budgetKeys.all })
}
export function useImportTransactions() {
  const invalidate = useInvalidateBudget()

  return useMutation({
    mutationFn: async ({ file, dryRun }: { file: File; dryRun: boolean }) => {
      const body = new FormData()
      body.append("file", file)

      const response = await fetch(`/api/transactions/import?dryRun=${dryRun}`, {
        method: "POST",
        body,
      })
      const payload: unknown = await response.json().catch(() => null)
      if (!response.ok) {
        throw toApiError(response.status, payload)
      }

      return payload as ImportReport
    },
    onSuccess: (report) => (report.committed ? invalidate() : undefined),
  })
}

export function useTransactionsCount(enabled = true) {
  return useQuery({
    queryKey: budgetKeys.count,
    enabled,
    queryFn: async () => (await unwrap(api.GET("/api/transactions/count"))).count ?? 0,
  })
}

export function useDeleteAllTransactions() {
  const invalidate = useInvalidateBudget()

  return useMutation({
    mutationFn: (confirmation: string) =>
      unwrap(api.POST("/api/transactions/delete-all", { body: { confirmation } })),
    onSuccess: invalidate,
  })
}

export async function downloadTransactionsCsv(
  scope: "filtered" | "all",
  filters?: TransactionFilters
) {
  const params = new URLSearchParams({ scope })
  if (scope === "filtered" && filters) {
    const query = toFilterQuery(filters)
    if (query.from) {
      params.set("from", query.from)
    }
    if (query.to) {
      params.set("to", query.to)
    }
    if (query.type) {
      params.set("type", query.type)
    }
    for (const id of query.categoryIds ?? []) {
      params.append("categoryIds", id)
    }
    for (const id of query.placeIds ?? []) {
      params.append("placeIds", id)
    }
  }

  const response = await fetch(`/api/transactions/export?${params}`)
  if (!response.ok) {
    throw toApiError(response.status, await response.json().catch(() => null))
  }

  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement("a")
  link.href = url
  link.download = "transactions.csv"
  link.click()
  URL.revokeObjectURL(url)
}
