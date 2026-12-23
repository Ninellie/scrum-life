import { useCallback, useEffect } from "react"
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { unwrap } from "@/api/api-error"
import { api } from "@/api/client"
import type { components } from "@/api/schema"
import type {
  ChartCurve,
  ChartPresetItem,
  ChartSize,
  ChartSplit,
  ChartType,
  XScale,
} from "@/charts/types"
import i18n from "@/i18n"

export type PresetPage = "stats" | "wallet"
export type PagePresetDto = components["schemas"]["PagePresetDto"]

export type PagePresetSnapshot<TFilters = unknown> = {
  charts: ChartPresetItem[]
  filters: TFilters
}

const DEBOUNCE_MS = 500
const CHART_TYPES: readonly ChartType[] = ["line", "bar", "donut"]
const X_SCALES: readonly XScale[] = ["day", "week", "month"]
const CHART_SPLITS: readonly ChartSplit[] = ["none", "category"]
const CHART_SIZES: readonly ChartSize[] = ["small", "medium", "large"]
const CHART_CURVES: readonly ChartCurve[] = ["monotone", "linear", "natural", "step"]

export function presetKey(userId: string, page: PresetPage) {
  return ["presets", userId, page] as const
}

type SaveState = {
  timer: ReturnType<typeof setTimeout> | null
  pending: PagePresetSnapshot | null
  active: boolean
  generation: number
}

const saveStates = new Map<string, SaveState>()

function stateKey(userId: string, page: PresetPage) {
  return `${userId}:${page}`
}

function getState(userId: string, page: PresetPage): SaveState {
  const key = stateKey(userId, page)
  let state = saveStates.get(key)
  if (!state) {
    state = { timer: null, pending: null, active: false, generation: 0 }
    saveStates.set(key, state)
  }

  return state
}

export function normalizeCharts(raw: PagePresetDto["charts"]): ChartPresetItem[] {
  if (!raw) {
    return []
  }

  return raw.flatMap((chart) => {
    if (
      !chart.id ||
      !chart.type ||
      !chart.metric ||
      !CHART_TYPES.includes(chart.type as ChartType)
    ) {
      return []
    }

    const type = chart.type as ChartType
    const xScale =
      type === "donut"
        ? null
        : X_SCALES.includes(chart.xScale as XScale)
          ? (chart.xScale as XScale)
          : "day"
    const split =
      type === "line"
        ? CHART_SPLITS.includes(chart.split as ChartSplit)
          ? (chart.split as ChartSplit)
          : "none"
        : null
    const size = CHART_SIZES.includes(chart.size as ChartSize)
      ? (chart.size as ChartSize)
      : chart.expanded === false
        ? "small"
        : type === "donut"
          ? "large"
          : "medium"
    const curve =
      type === "line"
        ? CHART_CURVES.includes(chart.curve as ChartCurve)
          ? (chart.curve as ChartCurve)
          : "monotone"
        : null
    const showValues = type === "line" ? chart.showValues === true : null

    return [
      {
        id: chart.id,
        type,
        metric: chart.metric,
        xScale,
        split,
        size,
        curve,
        showValues,
      },
    ]
  })
}

async function putPreset(page: PresetPage, snapshot: PagePresetSnapshot) {
  return unwrap(
    api.PUT("/api/users/me/presets/{page}", {
      params: { path: { page } },
      body: { charts: snapshot.charts, filters: snapshot.filters },
    })
  )
}

async function flush(userId: string, page: PresetPage, queryClient: QueryClient) {
  const state = getState(userId, page)
  if (state.active || !state.pending) {
    return
  }

  const snapshot = state.pending
  const generation = state.generation
  state.pending = null
  state.active = true

  try {
    const saved = await putPreset(page, snapshot)
    if (state.generation === generation && !state.pending) {
      queryClient.setQueryData(presetKey(userId, page), saved)
    }
  } catch {
    state.pending ??= snapshot
    toast.error(i18n.t("charts.saveFailed"))
  } finally {
    state.active = false
    if (state.pending) {
      void flush(userId, page, queryClient)
    }
  }
}

function scheduleSave(
  userId: string,
  page: PresetPage,
  queryClient: QueryClient,
  snapshot: PagePresetSnapshot
) {
  const state = getState(userId, page)
  state.pending = snapshot
  state.generation += 1

  if (state.timer) {
    clearTimeout(state.timer)
    state.timer = null
  }

  if (state.active) {
    return
  }

  state.timer = setTimeout(() => {
    state.timer = null
    void flush(userId, page, queryClient)
  }, DEBOUNCE_MS)
}

function flushNow(userId: string, page: PresetPage, queryClient: QueryClient) {
  const state = getState(userId, page)
  if (state.timer) {
    clearTimeout(state.timer)
    state.timer = null
  }

  if (!state.active && state.pending) {
    void flush(userId, page, queryClient)
  }
}

export function usePagePreset(userId: string | undefined, page: PresetPage) {
  return useQuery({
    queryKey: userId ? presetKey(userId, page) : ["presets", "anonymous", page],
    enabled: Boolean(userId),
    queryFn: () => unwrap(api.GET("/api/users/me/presets/{page}", { params: { path: { page } } })),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  })
}

/** Writes a snapshot to the cache immediately and queues a debounced PUT. */
export function useSavePagePreset(userId: string | undefined, page: PresetPage) {
  const queryClient = useQueryClient()

  return useCallback(
    (snapshot: PagePresetSnapshot) => {
      if (!userId) {
        return
      }

      queryClient.setQueryData(presetKey(userId, page), snapshot)
      scheduleSave(userId, page, queryClient, snapshot)
    },
    [page, queryClient, userId]
  )
}

/** Flushes any pending save immediately; runs on unmount as well. */
export function useFlushPagePreset(userId: string | undefined, page: PresetPage) {
  const queryClient = useQueryClient()
  const flushPage = useCallback(() => {
    if (userId) {
      flushNow(userId, page, queryClient)
    }
  }, [page, queryClient, userId])

  useEffect(() => flushPage, [flushPage])

  return flushPage
}
