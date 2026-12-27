import { useCallback, useState } from "react"
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query"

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

export type PresetPage = "stats" | "wallet"
export type PageViewDto = components["schemas"]["PageViewDto"]
export type PageViewsDto = components["schemas"]["PageViewsDto"]

export type PagePresetSnapshot<TFilters = unknown> = {
  charts: ChartPresetItem[]
  filters: TFilters
}

const CHART_TYPES: readonly ChartType[] = ["line", "bar", "donut"]
const X_SCALES: readonly XScale[] = ["day", "week", "month"]
const CHART_SPLITS: readonly ChartSplit[] = ["none", "category"]
const CHART_SIZES: readonly ChartSize[] = ["small", "medium", "large"]
const CHART_CURVES: readonly ChartCurve[] = ["monotone", "linear", "natural", "step"]

export function presetKey(userId: string, page: PresetPage) {
  return ["presets", userId, page] as const
}

export function normalizeCharts(raw: PageViewDto["charts"]): ChartPresetItem[] {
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
    const showValues = type === "donut" ? null : chart.showValues === true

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

export function activeViewOf(data: PageViewsDto | undefined): PageViewDto | undefined {
  const views = data?.views ?? []
  return views.find((view) => view.id === data?.activeViewId) ?? views[0]
}

export function snapshotsEqual(left: PagePresetSnapshot, right: PagePresetSnapshot) {
  return (
    JSON.stringify(left.charts) === JSON.stringify(right.charts) &&
    JSON.stringify(left.filters) === JSON.stringify(right.filters)
  )
}

async function putView(
  page: PresetPage,
  viewId: string,
  name: string,
  snapshot: PagePresetSnapshot
) {
  return unwrap(
    api.PUT("/api/users/me/presets/{page}/views/{id}", {
      params: { path: { page, id: viewId } },
      body: { name, charts: snapshot.charts, filters: snapshot.filters },
    })
  )
}

function patchView(
  queryClient: QueryClient,
  userId: string,
  page: PresetPage,
  saved: PageViewDto
) {
  queryClient.setQueryData<PageViewsDto>(presetKey(userId, page), (current) => {
    if (!current) {
      return current
    }

    return {
      ...current,
      views: (current.views ?? []).map((view) => (view.id === saved.id ? saved : view)),
    }
  })
}

export async function saveView(
  userId: string,
  page: PresetPage,
  viewId: string,
  name: string,
  snapshot: PagePresetSnapshot,
  queryClient: QueryClient
) {
  const saved = await putView(page, viewId, name, snapshot)
  patchView(queryClient, userId, page, saved)
  return saved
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

/** Local draft of the active view. Unsaved changes stay in memory until save. */
export function useViewDraft<TFilters>(
  viewId: string | undefined,
  savedCharts: ChartPresetItem[],
  savedFilters: TFilters
) {
  const [draft, setDraft] = useState<{
    viewId: string
    charts: ChartPresetItem[]
    filters: TFilters
  } | null>(null)

  if (draft && draft.viewId !== viewId) {
    setDraft(null)
  }

  const saved = { charts: savedCharts, filters: savedFilters }
  const current =
    viewId && draft?.viewId === viewId ? { charts: draft.charts, filters: draft.filters } : saved
  const dirty = Boolean(viewId) && !snapshotsEqual(current, saved)

  const update = useCallback(
    (next: PagePresetSnapshot<TFilters>) => {
      if (!viewId) {
        return
      }

      setDraft({ viewId, charts: next.charts, filters: next.filters })
    },
    [viewId]
  )

  const reset = useCallback(() => {
    setDraft(null)
  }, [])

  return { charts: current.charts, filters: current.filters, dirty, update, reset }
}

export function useSaveView(
  userId: string | undefined,
  page: PresetPage,
  viewId: string | undefined,
  viewName: string | undefined
) {
  const queryClient = useQueryClient()

  return useCallback(
    async (snapshot: PagePresetSnapshot) => {
      if (!userId || !viewId || viewName === undefined) {
        return
      }

      await saveView(userId, page, viewId, viewName, snapshot, queryClient)
    },
    [page, queryClient, userId, viewId, viewName]
  )
}
