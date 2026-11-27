import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { ApiError, unwrap } from "@/api/api-error"
import { api } from "@/api/client"
import type { components } from "@/api/schema"

export type CurrentUser = components["schemas"]["UserDto"]

const ME_KEY = ["me"] as const

async function fetchCurrentUser(): Promise<CurrentUser | null> {
  try {
    return await unwrap(api.GET("/api/auth/me"))
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return null
    }

    throw error
  }
}

export function useCurrentUser() {
  return useQuery({
    queryKey: ME_KEY,
    queryFn: fetchCurrentUser,
    staleTime: Infinity,
    retry: false,
  })
}

export function useLogin() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (body: components["schemas"]["LoginRequest"]) =>
      unwrap(api.POST("/api/auth/login", { body })),
    onSuccess: (user) => queryClient.setQueryData(ME_KEY, user),
  })
}

export function useRegister() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (body: components["schemas"]["RegisterRequest"]) =>
      unwrap(api.POST("/api/auth/register", { body })),
    onSuccess: (user) => queryClient.setQueryData(ME_KEY, user),
  })
}

export function useLogout() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => unwrap(api.POST("/api/auth/logout")),
    onSuccess: () => {
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== ME_KEY[0],
      })
      queryClient.setQueryData(ME_KEY, null)
    },
  })
}
