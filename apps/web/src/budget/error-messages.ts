import { ApiError } from "@/api/api-error"

export function collectMessages(error: unknown, local?: string | null) {
  const apiError = error instanceof ApiError ? error : null
  return [
    ...Object.values(apiError?.fieldErrors ?? {}).flat(),
    ...(apiError && Object.keys(apiError.fieldErrors).length === 0 ? [apiError.message] : []),
    ...(local ? [local] : []),
  ]
}

export function fieldInvalid(error: unknown, field: string) {
  return error instanceof ApiError && Boolean(error.fieldErrors[field])
}
