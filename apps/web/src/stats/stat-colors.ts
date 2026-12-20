import { useCallback, useMemo } from "react"

import { NEUTRAL_COLOR } from "@/lib/category-colors"
import { useStatCategories } from "@/stats/use-stats"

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
