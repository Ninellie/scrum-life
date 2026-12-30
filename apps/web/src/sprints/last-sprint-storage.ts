const LAST_SPRINT_KEY = "sprints:lastSelected:v1"

export function readLastSprintId() {
  try {
    return localStorage.getItem(LAST_SPRINT_KEY)
  } catch {
    // Storage can be unavailable in private mode or when disabled.
    return null
  }
}

export function writeLastSprintId(id: string) {
  try {
    localStorage.setItem(LAST_SPRINT_KEY, id)
  } catch {
    // Storage can be unavailable in private mode or when disabled.
  }
}

export function clearLastSprintId() {
  try {
    localStorage.removeItem(LAST_SPRINT_KEY)
  } catch {
    // Storage can be unavailable in private mode or when disabled.
  }
}
