import { useCallback, useMemo } from "react"

import { useStatCategories } from "@/stats/use-stats"

export const NEUTRAL_COLOR = "var(--muted-foreground)"

// Mirrors the API palette so that new categories get the same next color on both sides.
export const STAT_PALETTE = [
  "#f87171",
  "#fb923c",
  "#fbbf24",
  "#a3e635",
  "#4ade80",
  "#34d399",
  "#2dd4bf",
  "#38bdf8",
  "#60a5fa",
  "#818cf8",
  "#a78bfa",
  "#f472b6",
] as const

export function nextPaletteColor(existingCount: number) {
  return STAT_PALETTE[existingCount % STAT_PALETTE.length]
}

export function formatMultiplier(multiplier: number, language: string) {
  return `×${new Intl.NumberFormat(language, { maximumFractionDigits: 2 }).format(multiplier)}`
}

/** Color of a category; events without a category (or with an unknown one) are neutral. */
export function useCategoryColor() {
  const categories = useStatCategories()
  const colors = useMemo(
    () => new Map((categories.data ?? []).map((category) => [category.id!, category.color!])),
    [categories.data]
  )

  return useCallback(
    (id: string | null | undefined) => (id ? (colors.get(id) ?? NEUTRAL_COLOR) : NEUTRAL_COLOR),
    [colors]
  )
}
