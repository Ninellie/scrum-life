import { cn } from "cn"

import { NEUTRAL_COLOR } from "@/lib/category-colors"

const HATCH_STYLE = {
  backgroundImage:
    "repeating-linear-gradient(45deg, transparent 0 1.5px, color-mix(in oklab, var(--card) 55%, transparent) 1.5px 3px)",
}

export type ChartLegendItem = {
  id: string
  name: string
  color: string
  hatched?: boolean
}

export function chartFocusClass(focusedId: string | null, seriesId: string) {
  return cn(
    "chart-focus-target",
    focusedId != null && focusedId === seriesId && "chart-focus-active"
  )
}

export function ChartLegendList({
  items,
  onHoverChange,
}: {
  items: ChartLegendItem[]
  onHoverChange?: (id: string | null) => void
}) {
  return (
    <ul
      className="flex h-full min-h-0 w-40 shrink-0 flex-col gap-1 overflow-y-auto py-1 pr-2 text-sm"
      onMouseLeave={() => onHoverChange?.(null)}
    >
      {items.map((item) => (
        <li
          key={item.id}
          className="flex h-6 w-full min-w-0 items-center gap-2"
          onMouseEnter={() => onHoverChange?.(item.id)}
        >
          <span
            className="size-2.5 shrink-0 rounded-full"
            style={{
              backgroundColor: item.color || NEUTRAL_COLOR,
              ...(item.hatched ? HATCH_STYLE : null),
            }}
          />
          <span className="truncate text-muted-foreground">{item.name}</span>
        </li>
      ))}
    </ul>
  )
}
