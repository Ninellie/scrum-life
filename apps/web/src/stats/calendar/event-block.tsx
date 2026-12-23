import { memo, type PointerEvent } from "react"

import { cn } from "@/lib/utils"
import type { PlacedSegment } from "@/stats/calendar/layout-events"
import type { ResizeEdge } from "@/stats/calendar/use-drag-resize"
import { endOf, timePart } from "@/stats/stat-time"
import type { Stat } from "@/stats/use-stats"

export const HOUR_PX = 48
export const MINUTE_PX = HOUR_PX / 60
export const CARD_GAP_PX = 12
const MIN_BLOCK_PX = 14
const TWO_LINES_PX = 34

export function eventSlot(segment: PlacedSegment) {
  return {
    height: Math.max((segment.endMinute - segment.startMinute) * MINUTE_PX, MIN_BLOCK_PX),
  }
}

export function eventSlotStyle(segment: PlacedSegment) {
  const { height } = eventSlot(segment)
  return {
    top: segment.startMinute * MINUTE_PX,
    height,
    left: `${(segment.column / segment.columns) * 100}%`,
    width: `calc(${100 / segment.columns}% - ${CARD_GAP_PX}px)`,
  }
}

type EventFaceProps = {
  label: string
  interval: string
  color: string
  height: number
  selected?: boolean
  continuesBefore?: boolean
  continuesAfter?: boolean
}

export function EventFace({
  label,
  interval,
  color,
  height,
  selected = false,
  continuesBefore = false,
  continuesAfter = false,
}: EventFaceProps) {
  return (
    <span
      className={cn(
        "relative isolate flex size-full overflow-hidden rounded-md border-l-[3px] px-1.5 py-0.5 text-left text-xs leading-tight text-white transition-shadow",
        continuesBefore && "rounded-t-none",
        continuesAfter && "rounded-b-none",
        selected ? "ring-2 ring-primary" : "focus-visible:ring-2 focus-visible:ring-ring"
      )}
      style={{
        borderLeftColor: color,
        backgroundColor: color,
      }}
    >
      <span
        className={cn(
          "pointer-events-none absolute inset-0",
          selected ? "bg-black/40" : "bg-black/60"
        )}
      />
      <span
        className={cn(
          "relative min-w-0",
          selected ? "text-white" : "opacity-60",
          height >= TWO_LINES_PX ? "flex flex-col" : "truncate"
        )}
      >
        <span className="truncate font-medium">{label}</span>
        {height >= TWO_LINES_PX ? (
          <span
            className={cn(
              "truncate text-[11px] tabular-nums",
              selected ? "text-white" : "text-white/80"
            )}
          >
            {interval}
          </span>
        ) : null}
      </span>
    </span>
  )
}

export function EventOutline({ segment, color }: { segment: PlacedSegment; color: string }) {
  return (
    <div className="pointer-events-none absolute z-20" style={eventSlotStyle(segment)}>
      <span
        className={cn(
          "block size-full rounded-md border-2",
          segment.continuesBefore && "rounded-t-none",
          segment.continuesAfter && "rounded-b-none"
        )}
        style={{ borderColor: color }}
      />
    </div>
  )
}

type EventBlockProps = {
  segment: PlacedSegment
  label: string
  color: string
  selected: boolean
  dragging: boolean
  onPointerDown: (event: PointerEvent<HTMLButtonElement>, stat: Stat) => void
  onResizePointerDown: (event: PointerEvent<HTMLElement>, stat: Stat, edge: ResizeEdge) => void
  onSelect: (id: string) => void
}

function EventBlockView({
  segment,
  label,
  color,
  selected,
  dragging,
  onPointerDown,
  onResizePointerDown,
  onSelect,
}: EventBlockProps) {
  const { stat } = segment
  const { height } = eventSlot(segment)
  const interval = `${timePart(stat.startAt!)}–${timePart(endOf(stat.startAt!, stat.durationMinutes!))}`

  return (
    <button
      type="button"
      data-event-id={stat.id}
      aria-pressed={selected}
      aria-label={`${label}, ${interval}`}
      className={cn("absolute outline-none", dragging && "z-20")}
      style={eventSlotStyle(segment)}
      onPointerDown={(event) => onPointerDown(event, stat)}
      onClick={() => onSelect(stat.id!)}
    >
      <EventFace
        label={label}
        interval={interval}
        color={color}
        height={height}
        selected={selected}
        continuesBefore={segment.continuesBefore}
        continuesAfter={segment.continuesAfter}
      />
      {segment.continuesBefore ? null : (
        <span
          data-resize-edge="start"
          className="absolute inset-x-0 top-0 z-10 h-1.5 cursor-ns-resize"
          onPointerDown={(event) => onResizePointerDown(event, stat, "start")}
        />
      )}
      {segment.continuesAfter ? null : (
        <span
          data-resize-edge="end"
          className="absolute inset-x-0 bottom-0 z-10 h-1.5 cursor-ns-resize"
          onPointerDown={(event) => onResizePointerDown(event, stat, "end")}
        />
      )}
    </button>
  )
}

export const EventBlock = memo(EventBlockView)
