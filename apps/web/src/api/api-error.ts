type ProblemBody = {
  detail?: string | null
  errors?: Record<string, string[]> | null
}

export class ApiError extends Error {
  readonly status: number
  readonly fieldErrors: Record<string, string[]>

  constructor(status: number, message: string, fieldErrors: Record<string, string[]>) {
    super(message)
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

export function toApiError(status: number, body: unknown): ApiError {
  const problem = (body ?? {}) as ProblemBody
  return new ApiError(
    status,
    problem.detail ?? "Unexpected error.",
    problem.errors ?? {}
  )
}

type ApiResult<T> = {
  data?: T
  error?: unknown
  response: Response
}

export async function unwrap<T>(request: Promise<ApiResult<T>>): Promise<T> {
  const { data, error, response } = await request
  if (!response.ok) {
    throw toApiError(response.status, error)
  }

  return data as T
}
