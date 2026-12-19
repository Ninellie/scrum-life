import { memo } from "react"

import { cn } from "@/lib/utils"
import type { PlacedSegment } from "@/stats/calendar/layout-events"
import { endOf, timePart } from "@/stats/stat-time"

export const HOUR_PX = 48
export const MINUTE_PX = HOUR_PX / 60
const MIN_BLOCK_PX = 14
const TWO_LINES_PX = 34

type EventBlockProps = {
  segment: PlacedSegment
  label: string
  color: string
  selected: boolean
  onSelect: (id: string) => void
}

function EventBlockView({ segment, label, color, selected, onSelect }: EventBlockProps) {
  const { stat } = segment
  const height = Math.max((segment.endMinute - segment.startMinute) * MINUTE_PX, MIN_BLOCK_PX)
  const interval = `${timePart(stat.startAt!)}–${timePart(endOf(stat.startAt!, stat.durationMinutes!))}`

  return (
    <button
      type="button"
      data-event-id={stat.id}
      aria-pressed={selected}
      aria-label={`${label}, ${interval}`}
      className="absolute px-px outline-none"
      style={{
        top: segment.startMinute * MINUTE_PX,
        height,
        left: `${(segment.column / segment.columns) * 100}%`,
        width: `${100 / segment.columns}%`,
      }}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={() => onSelect(stat.id!)}
    >
      <span
        className={cn(
          "relative flex size-full overflow-hidden rounded-md border-l-[3px] px-1.5 py-0.5 text-left text-xs leading-tight transition-shadow",
          segment.continuesBefore && "rounded-t-none",
          segment.continuesAfter && "rounded-b-none",
          selected ? "ring-2 ring-primary" : "focus-visible:ring-2 focus-visible:ring-ring"
        )}
        style={{
          borderLeftColor: color,
          backgroundColor: `color-mix(in oklch, ${color} 30%, var(--card))`,
        }}
      >
        <span className={cn("min-w-0", height >= TWO_LINES_PX ? "flex flex-col" : "truncate")}>
          <span className="truncate font-medium">{label}</span>
          {height >= TWO_LINES_PX ? (
            <span className="truncate text-[11px] text-muted-foreground tabular-nums">
              {interval}
            </span>
          ) : null}
        </span>
      </span>
    </button>
  )
}

export const EventBlock = memo(EventBlockView)
