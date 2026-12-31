import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { unwrap } from "@/api/api-error"
import { api } from "@/api/client"
import type { components } from "@/api/schema"

export type Goal = components["schemas"]["GoalDto"]

const MAX_GOALS = 100

const goalKeys = {
  all: ["goals"] as const,
  sprint: (sprintId: string) => ["goals", sprintId] as const,
}

/** Goals of the sprint in the order they were written down. */
export function useSprintGoals(sprintId: string) {
  return useQuery({
    queryKey: goalKeys.sprint(sprintId),
    queryFn: async ({ signal }) => {
      const page = await unwrap(
        api.GET("/api/goals", {
          signal,
          params: { query: { limit: MAX_GOALS, "filter[sprintId]": sprintId } },
        })
      )
      return (page.items ?? []).toSorted((a, b) => a.createdAt!.localeCompare(b.createdAt!))
    },
  })
}

function useGoalMutation<TVariables, TData>(
  mutationFn: (variables: TVariables) => Promise<TData>
) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn,
    onError: (error) => toast.error(error.message),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: goalKeys.all }),
  })
}

export function useCreateGoal() {
  return useGoalMutation(({ sprintId, name }: { sprintId: string; name: string }) =>
    unwrap(api.POST("/api/goals", { body: { sprintId, name, points: 0 } }))
  )
}

export function useUpdateGoal() {
  return useGoalMutation(({ goal, name }: { goal: Goal; name: string }) =>
    unwrap(
      api.PUT("/api/goals/{id}", {
        params: { path: { id: goal.id! } },
        body: { name, points: goal.points },
      })
    )
  )
}

export function useDeleteGoal() {
  return useGoalMutation((id: string) =>
    unwrap(api.DELETE("/api/goals/{id}", { params: { path: { id } } }))
  )
}
