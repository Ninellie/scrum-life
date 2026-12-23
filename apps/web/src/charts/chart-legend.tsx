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

export function ChartLegendList({ items }: { items: ChartLegendItem[] }) {
  return (
    <ul className="flex h-full min-h-0 w-40 shrink-0 flex-col gap-1 overflow-y-auto py-1 pr-2 text-sm">
      {items.map((item) => (
        <li key={item.id} className="flex h-6 min-w-0 items-center gap-2">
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
