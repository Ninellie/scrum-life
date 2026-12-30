const LAST_PROJECT_KEY = "tasks:lastProject:v1"

export function readLastProjectId() {
  try {
    return localStorage.getItem(LAST_PROJECT_KEY)
  } catch {
    // Storage can be unavailable in private mode or when disabled.
    return null
  }
}

export function writeLastProjectId(id: string) {
  try {
    localStorage.setItem(LAST_PROJECT_KEY, id)
  } catch {
    // Storage can be unavailable in private mode or when disabled.
  }
}
