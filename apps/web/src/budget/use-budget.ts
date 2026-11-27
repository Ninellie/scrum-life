import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"

import { toApiError, unwrap } from "@/api/api-error"
import { api } from "@/api/client"
import type { components } from "@/api/schema"

export type Category = components["schemas"]["CategoryDto"]
export type Place = components["schemas"]["PlaceDto"]
export type Transaction = components["schemas"]["TransactionDto"]
export type CategoryType = components["schemas"]["CategoryType"]
export type ImportReport = components["schemas"]["ImportReportDto"]

export type CategoryInput = { name: string; type: CategoryType; description: string }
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
  transactions: (from?: string, to?: string) =>
    ["budget", "transactions", from ?? "", to ?? ""] as const,
  summary: (from?: string, to?: string) => ["budget", "summary", from ?? "", to ?? ""] as const,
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

  return items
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

  return items
}

export function useCategories() {
  return useQuery({ queryKey: budgetKeys.categories, queryFn: fetchAllCategories })
}

export function usePlaces() {
  return useQuery({ queryKey: budgetKeys.places, queryFn: fetchAllPlaces })
}

export function useTransactions(from?: string, to?: string) {
  return useInfiniteQuery({
    queryKey: budgetKeys.transactions(from, to),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET("/api/transactions", {
          params: {
            query: {
              cursor: pageParam,
              limit: PAGE_SIZE,
              sort: "-date",
              "filter[from]": from,
              "filter[to]": to,
            },
          },
        })
      ),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  })
}

export function useBudgetSummary(from?: string, to?: string) {
  return useQuery({
    queryKey: budgetKeys.summary(from, to),
    queryFn: () => unwrap(api.GET("/api/budget/summary", { params: { query: { from, to } } })),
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
