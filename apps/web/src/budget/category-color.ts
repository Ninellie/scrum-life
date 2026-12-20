import { useCallback, useMemo } from "react"

import { useCategories } from "@/budget/use-budget"
import { NEUTRAL_COLOR } from "@/lib/category-colors"

/** Color of a category; an unknown category is neutral. */
export function useCategoryColor() {
  const categories = useCategories()
  const colors = useMemo(
    () => new Map((categories.data ?? []).map((category) => [category.id!, category.color!])),
    [categories.data]
  )

  return useCallback((id: string) => colors.get(id) ?? NEUTRAL_COLOR, [colors])
}
