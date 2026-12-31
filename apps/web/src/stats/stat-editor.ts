import { useCallback, useMemo, useSyncExternalStore } from "react"
import { useQueryClient, type QueryClient } from "@tanstack/react-query"

import { unwrap } from "@/api/api-error"
import { api } from "@/api/client"
import {
  invalidateStatData,
  patchStatCaches,
  useStatCategories,
  type Stat,
  type StatInput,
} from "@/stats/use-stats"
import { endOf } from "@/stats/stat-time"

export type StatPatch = Partial<StatInput>

type Entry = {
  /** Last version known to be stored on the server. */
  saved: Stat
  /** Changes sent in the request that is currently running. */
  inFlight: StatPatch | null
  /** Changes accumulated while a request is running (or after a failure). */
  pending: StatPatch | null
  /** A field that changes reports, ordering or counters was edited. */
  structural: boolean
  error: Error | null
}

const STRUCTURAL_FIELDS = ["startAt", "durationMinutes", "categoryId", "taskId"] as const

const entries = new Map<string, Entry>()
const listeners = new Set<() => void>()
let version = 0

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function setEntry(id: string, entry: Entry | null) {
  if (entry) {
    entries.set(id, entry)
  } else {
    entries.delete(id)
  }

  version += 1
  for (const listener of listeners) {
    listener()
  }
}

function isStructural(patch: StatPatch) {
  return STRUCTURAL_FIELDS.some((field) => field in patch)
}

function toInput(stat: Stat, patch: StatPatch): StatInput {
  return {
    name: stat.name ?? null,
    description: stat.description ?? null,
    categoryId: stat.categoryId ?? null,
    startAt: stat.startAt!,
    durationMinutes: stat.durationMinutes!,
    taskId: stat.taskId ?? null,
    ...patch,
  }
}

async function flush(queryClient: QueryClient, id: string) {
  const entry = entries.get(id)
  if (!entry || entry.inFlight || !entry.pending) {
    return
  }

  const patch = entry.pending
  setEntry(id, { ...entry, inFlight: patch, pending: null, error: null })

  try {
    const saved = await unwrap(
      api.PUT("/api/stats/{id}", {
        params: { path: { id } },
        body: toInput(entry.saved, patch),
      })
    )
    const current = entries.get(id)!
    const structural = current.structural || isStructural(patch)
    patchStatCaches(queryClient, saved)

    if (current.pending) {
      setEntry(id, { ...current, saved, inFlight: null, structural })
      void flush(queryClient, id)
      return
    }

    // Let the query cache notify its observers first so the row never shows stale data.
    setEntry(id, { ...current, saved, inFlight: null, structural })
    setTimeout(() => {
      const latest = entries.get(id)
      if (latest && !latest.inFlight && !latest.pending && !latest.error) {
        setEntry(id, null)
        if (latest.structural) {
          void invalidateStatData(queryClient)
        }
      }
    }, 0)
  } catch (caught) {
    const current = entries.get(id)!
    setEntry(id, {
      ...current,
      inFlight: null,
      pending: { ...patch, ...current.pending },
      error: caught instanceof Error ? caught : new Error(String(caught)),
    })
  }
}

function enqueue(queryClient: QueryClient, stat: Stat, patch: StatPatch) {
  const id = stat.id!
  const current = entries.get(id)
  const entry: Entry = current
    ? { ...current, pending: { ...current.pending, ...patch }, error: null }
    : {
        saved: stat,
        inFlight: null,
        pending: patch,
        structural: false,
        error: null,
      }

  setEntry(id, entry)
  void flush(queryClient, id)
}

/** Queues an edit of an event outside of a component (for example right after it was created). */
export function editStat(queryClient: QueryClient, stat: Stat, patch: StatPatch) {
  enqueue(queryClient, entries.get(stat.id!)?.saved ?? stat, patch)
}

export type StatView = Stat & { endAt: string }

export type StatEditor = {
  stat: StatView
  edit: (patch: StatPatch) => void
  retry: () => void
  isSaving: boolean
  error: Error | null
}

/**
 * Edits one event. Only one PUT per event runs at a time: edits made meanwhile are merged into a draft
 * and sent after the response. The returned stat already includes unsaved edits.
 */
export function useStatEditor(stat: Stat): StatEditor {
  const queryClient = useQueryClient()
  const id = stat.id!
  const entry = useSyncExternalStore(
    subscribe,
    () => entries.get(id),
    () => undefined
  )

  const view = useMemo<StatView>(() => {
    const merged = entry ? { ...entry.saved, ...entry.inFlight, ...entry.pending } : stat
    return { ...merged, endAt: endOf(merged.startAt!, merged.durationMinutes!) }
  }, [entry, stat])

  const edit = useCallback(
    (patch: StatPatch) => enqueue(queryClient, entries.get(id)?.saved ?? stat, patch),
    [queryClient, id, stat]
  )
  const retry = useCallback(() => {
    const current = entries.get(id)
    if (current) {
      setEntry(id, { ...current, error: null })
      void flush(queryClient, id)
    }
  }, [queryClient, id])

  return {
    stat: view,
    edit,
    retry,
    isSaving: Boolean(entry && (entry.inFlight || entry.pending) && !entry.error),
    error: entry?.error ?? null,
  }
}

/** The given events with unsaved edits applied, so lists and the calendar react to edits immediately. */
export function useStatsWithDrafts(stats: Stat[]) {
  const currentVersion = useSyncExternalStore(
    subscribe,
    () => version,
    () => 0
  )

  return useMemo(() => {
    void currentVersion
    return entries.size === 0
      ? stats
      : stats.map((stat) => {
          const entry = entries.get(stat.id!)
          return entry ? { ...entry.saved, ...entry.inFlight, ...entry.pending } : stat
        })
  }, [stats, currentVersion])
}

/** Points of an event: hours × multiplier of its category (0 without a category). */
export function usePointsOf() {
  const categories = useStatCategories()
  const multipliers = useMemo(
    () =>
      new Map((categories.data ?? []).map((category) => [category.id!, category.multiplier ?? 0])),
    [categories.data]
  )

  return useCallback(
    (stat: Pick<Stat, "categoryId" | "durationMinutes" | "points">) => {
      if (!stat.categoryId) {
        return 0
      }

      const multiplier = multipliers.get(stat.categoryId)
      return multiplier === undefined
        ? (stat.points ?? 0)
        : (stat.durationMinutes! / 60) * multiplier
    },
    [multipliers]
  )
}
