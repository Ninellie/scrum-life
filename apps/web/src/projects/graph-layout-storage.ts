export type GraphNodePosition = {
  x: number
  y: number
}

export type GraphLayoutRecord = {
  revealCompleted: boolean
  positions: Record<string, GraphNodePosition>
}

const DB_NAME = "scrum-life.projects-graph"
const DB_VERSION = 1
const STORE_NAME = "layout"
const LAYOUT_KEY = "current"

const EMPTY_LAYOUT: GraphLayoutRecord = {
  revealCompleted: false,
  positions: {},
}

function openLayoutDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onerror = () =>
      reject(request.error ?? new Error("Failed to open graph layout DB"))
    request.onupgradeneeded = () => {
      const database = request.result
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME)
      }
    }
    request.onsuccess = () => resolve(request.result)
  })
}

function normalizeLayout(value: unknown): GraphLayoutRecord {
  if (!value || typeof value !== "object") {
    return { ...EMPTY_LAYOUT, positions: {} }
  }
  const record = value as Partial<GraphLayoutRecord>
  const positions: Record<string, GraphNodePosition> = {}
  if (record.positions && typeof record.positions === "object") {
    for (const [nodeId, position] of Object.entries(record.positions)) {
      if (
        position &&
        typeof position.x === "number" &&
        typeof position.y === "number" &&
        Number.isFinite(position.x) &&
        Number.isFinite(position.y)
      ) {
        positions[nodeId] = { x: position.x, y: position.y }
      }
    }
  }
  return {
    revealCompleted: record.revealCompleted === true,
    positions,
  }
}

export async function loadGraphLayout(): Promise<GraphLayoutRecord> {
  try {
    const database = await openLayoutDb()
    try {
      const record = await new Promise<unknown>((resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, "readonly")
        const store = transaction.objectStore(STORE_NAME)
        const request = store.get(LAYOUT_KEY)
        request.onerror = () =>
          reject(request.error ?? new Error("Failed to read graph layout"))
        transaction.oncomplete = () => resolve(request.result)
        transaction.onerror = () =>
          reject(transaction.error ?? new Error("Failed to read graph layout"))
        transaction.onabort = () =>
          reject(transaction.error ?? new Error("Failed to read graph layout"))
      })
      return normalizeLayout(record)
    } finally {
      database.close()
    }
  } catch {
    return { ...EMPTY_LAYOUT, positions: {} }
  }
}

export async function saveGraphLayout(
  record: GraphLayoutRecord
): Promise<void> {
  try {
    const database = await openLayoutDb()
    try {
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, "readwrite")
        const store = transaction.objectStore(STORE_NAME)
        store.put(normalizeLayout(record), LAYOUT_KEY)
        transaction.oncomplete = () => resolve()
        transaction.onerror = () =>
          reject(transaction.error ?? new Error("Failed to save graph layout"))
        transaction.onabort = () =>
          reject(transaction.error ?? new Error("Failed to save graph layout"))
      })
    } finally {
      database.close()
    }
  } catch {
    /* ignore */
  }
}

export async function clearGraphLayout(): Promise<void> {
  await saveGraphLayout({ revealCompleted: false, positions: {} })
}
