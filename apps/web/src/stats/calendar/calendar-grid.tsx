import {
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type PointerEventHandler,
  type Ref,
} from "react"
import { useTranslation } from "react-i18next"

import { todayLocal } from "@/budget/budget-utils"
import { CALENDAR_DAYS, dateOfIndex, indexOfDate } from "@/stats/calendar/day-index"
import { DragGhost } from "@/stats/calendar/drag-ghost"
import { EventBlock, EventOutline, HOUR_PX, MINUTE_PX } from "@/stats/calendar/event-block"
import { layoutDays, type PlacedSegment } from "@/stats/calendar/layout-events"
import { useDragCreate, type DragPreview } from "@/stats/calendar/use-drag-create"
import { useDragMove } from "@/stats/calendar/use-drag-move"
import { useDragResize, type ResizePreview } from "@/stats/calendar/use-drag-resize"
import { cn } from "@/lib/utils"
import { eventLabel, useStatFormat } from "@/stats/stat-format"
import {
  datePart,
  endOf,
  MINUTES_PER_DAY,
  minutesOfDay,
  splitByMidnight,
  timePart,
  type DaySegment,
} from "@/stats/stat-time"
import type { Stat } from "@/stats/use-stats"

const GUTTER_PX = 56
const HEADER_PX = 36
const MIN_COLUMN_PX = 100
const MAX_VISIBLE_DAYS = 7
const BUFFER_DAYS = 7
const INITIAL_SCROLL_MINUTE = 6 * 60 + 30

export type CalendarGridHandle = {
  /** Scrolls so that the given date is the first visible day. */
  scrollToDate: (date: string) => void
}

export type VisibleDays = { first: string; last: string }

function parseUtc(date: string) {
  return new Date(`${date}T00:00:00Z`)
}

function localNow() {
  const date = new Date()
  const pad = (value: number) => String(value).padStart(2, "0")
  return `${todayLocal()}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function useNowLocal() {
  const [now, setNow] = useState(localNow)

  useEffect(() => {
    const timer = setInterval(() => setNow(localNow()), 30_000)
    return () => clearInterval(timer)
  }, [])

  return now
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

type DayColumnProps = {
  day: string
  left: number
  width: number
  segments: PlacedSegment[]
  nowMinute: number | null
  previewSegment: DaySegment | null
  previewLabel: string
  outlineSegments: PlacedSegment[]
  selectedId: string | null
  categoryNames: Map<string, string>
  fallbackLabel: string
  colorOf: (id: string | null | undefined) => string
  draggingId: string | null
  onEventPointerDown: (event: PointerEvent<HTMLButtonElement>, stat: Stat) => void
  onResizePointerDown: (
    event: PointerEvent<HTMLElement>,
    stat: Stat,
    edge: "start" | "end"
  ) => void
  onSelect: (id: string) => void
  onPointerDown: PointerEventHandler<HTMLElement>
  onPointerMove: PointerEventHandler<HTMLElement>
  onPointerUp: PointerEventHandler<HTMLElement>
  onPointerCancel: PointerEventHandler<HTMLElement>
}

const DayColumn = memo(function DayColumn({
  day,
  left,
  width,
  segments,
  nowMinute,
  previewSegment,
  previewLabel,
  outlineSegments,
  selectedId,
  categoryNames,
  fallbackLabel,
  colorOf,
  draggingId,
  onEventPointerDown,
  onResizePointerDown,
  onSelect,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
}: DayColumnProps) {
  return (
    <div
      data-day={day}
      className={cn("absolute top-0 border-l", nowMinute !== null && "bg-primary/[0.03]")}
      style={{
        left,
        width,
        height: 24 * HOUR_PX,
        backgroundImage: "linear-gradient(to bottom, var(--border) 1px, transparent 1px)",
        backgroundSize: `100% ${HOUR_PX}px`,
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
    >
      {segments.map((segment) =>
        segment.stat.id === draggingId ? null : (
          <EventBlock
            key={`${segment.stat.id}-${segment.date}`}
            segment={segment}
            label={eventLabel(
              segment.stat,
              segment.stat.categoryId ? categoryNames.get(segment.stat.categoryId) : undefined,
              fallbackLabel
            )}
            color={colorOf(segment.stat.categoryId)}
            selected={segment.stat.id === selectedId}
            dragging={false}
            onPointerDown={onEventPointerDown}
            onResizePointerDown={onResizePointerDown}
            onSelect={onSelect}
          />
        )
      )}
      {outlineSegments.map((segment) => (
        <EventOutline
          key={`outline-${segment.stat.id}-${segment.date}`}
          segment={segment}
          color={colorOf(segment.stat.categoryId)}
        />
      ))}
      {previewSegment ? (
        <div
          className="pointer-events-none absolute right-3 left-0 overflow-hidden rounded-md border border-dashed border-primary bg-primary/15"
          style={{
            top: previewSegment.startMinute * MINUTE_PX,
            height: (previewSegment.endMinute - previewSegment.startMinute) * MINUTE_PX,
          }}
        >
          <span className="block truncate px-1.5 text-[11px] leading-snug text-primary tabular-nums">
            {previewLabel}
          </span>
        </div>
      ) : null}
      {nowMinute !== null ? (
        <div
          className="pointer-events-none absolute inset-x-0 z-10 flex items-center"
          style={{ top: (nowMinute / MINUTES_PER_DAY) * 24 * HOUR_PX }}
        >
          <span className="-ml-1 size-2 rounded-full bg-destructive" />
          <span className="h-px flex-1 bg-destructive" />
        </div>
      ) : null}
    </div>
  )
})

type CalendarGridProps = {
  ref?: Ref<CalendarGridHandle>
  /** The date that is the first visible day when the grid mounts. */
  initialDate: string
  /** Events of the loaded days (with unsaved edits applied). */
  stats: Stat[]
  selectedId: string | null
  categoryNames: Map<string, string>
  colorOf: (id: string | null | undefined) => string
  /** The time interval picked on the grid (or being dragged), shown as a dashed block. */
  draft: DragPreview | null
  onSelect: (id: string) => void
  onDraftChange: (preview: DragPreview) => void
  onDraftCommit: (preview: DragPreview) => void
  onDraftCancel: () => void
  onMove: (stat: Stat, startAt: string) => void
  onResize: (stat: Stat, startAt: string, durationMinutes: number) => void
  onVisibleChange: (visible: VisibleDays) => void
}

/**
 * Time grid with one column per day. It scrolls horizontally over a very long strip of days and only
 * renders the columns around the viewport.
 */
export function CalendarGrid({
  ref,
  initialDate,
  stats,
  selectedId,
  categoryNames,
  colorOf,
  draft,
  onSelect,
  onDraftChange,
  onDraftCommit,
  onDraftCancel,
  onMove,
  onResize,
  onVisibleChange,
}: CalendarGridProps) {
  const { i18n, t } = useTranslation()
  const format = useStatFormat()
  const scrollRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef(0)
  const anchorRef = useRef(indexOfDate(initialDate))
  const reportedRef = useRef("")
  const [width, setWidth] = useState(0)
  const [range, setRange] = useState(() => {
    const first = indexOfDate(initialDate)
    return { first, last: first + MAX_VISIBLE_DAYS - 1 }
  })
  const now = useNowLocal()
  const today = datePart(now)
  const [move, setMove] = useState<{ id: string; startAt: string } | null>(null)
  const [resize, setResize] = useState<ResizePreview | null>(null)
  const dragHandlers = useDragCreate({
    onChange: onDraftChange,
    onCommit: onDraftCommit,
    onCancel: onDraftCancel,
  })

  const dayAreaWidth = Math.max(width - GUTTER_PX, 0)
  const visibleDays = clamp(Math.floor(dayAreaWidth / MIN_COLUMN_PX), 1, MAX_VISIBLE_DAYS)
  const columnWidth = dayAreaWidth > 0 ? dayAreaWidth / visibleDays : 0

  const syncRange = useCallback(() => {
    const node = scrollRef.current
    if (!node || columnWidth === 0) {
      return
    }

    anchorRef.current = node.scrollLeft / columnWidth
    const first = clamp(Math.floor(node.scrollLeft / columnWidth), 0, CALENDAR_DAYS - 1)
    const last = clamp(
      Math.floor((node.scrollLeft + node.clientWidth - GUTTER_PX - 1) / columnWidth),
      first,
      CALENDAR_DAYS - 1
    )

    setRange((previous) =>
      previous.first === first && previous.last === last ? previous : { first, last }
    )

    const key = `${first}:${last}`
    if (key !== reportedRef.current) {
      reportedRef.current = key
      onVisibleChange({ first: dateOfIndex(first), last: dateOfIndex(last) })
    }
  }, [columnWidth, onVisibleChange])

  useLayoutEffect(() => {
    const node = scrollRef.current!
    node.scrollTop = INITIAL_SCROLL_MINUTE * MINUTE_PX

    const observer = new ResizeObserver(() => setWidth(node.clientWidth))
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  // Keeps the same first day at the left edge when the column width changes.
  useLayoutEffect(() => {
    if (columnWidth > 0 && scrollRef.current) {
      scrollRef.current.scrollLeft = anchorRef.current * columnWidth
      syncRange()
    }
  }, [columnWidth, syncRange])

  useEffect(() => () => cancelAnimationFrame(frameRef.current), [])

  const handleScroll = useCallback(() => {
    if (frameRef.current === 0) {
      frameRef.current = requestAnimationFrame(() => {
        frameRef.current = 0
        syncRange()
      })
    }
  }, [syncRange])

  useImperativeHandle(
    ref,
    () => ({
      scrollToDate(date) {
        const node = scrollRef.current
        if (!node || columnWidth === 0) {
          return
        }

        const left = indexOfDate(date) * columnWidth
        const distance = Math.abs(left - node.scrollLeft) / columnWidth
        node.scrollTo({ left, behavior: distance <= 21 ? "smooth" : "auto" })
      },
    }),
    [columnWidth]
  )

  const firstRendered = Math.max(range.first - BUFFER_DAYS, 0)
  const lastRendered = Math.min(range.last + BUFFER_DAYS, CALENDAR_DAYS - 1)
  const days = useMemo(
    () =>
      Array.from({ length: lastRendered - firstRendered + 1 }, (_, offset) => ({
        index: firstRendered + offset,
        date: dateOfIndex(firstRendered + offset),
      })),
    [firstRendered, lastRendered]
  )
  const handleMovePreview = useCallback((id: string, startAt: string | null) => {
    setMove(startAt ? { id, startAt } : null)
  }, [])
  const moveDrag = useDragMove({
    onPreview: handleMovePreview,
    onCommit: onMove,
    onSelect,
  })
  const handleResizePreview = useCallback((preview: ResizePreview | null) => {
    setResize(preview)
  }, [])
  const resizeDrag = useDragResize({
    onPreview: handleResizePreview,
    onCommit: onResize,
    onSelect,
  })
  const handleSelect = useCallback(
    (id: string) => {
      if (resizeDrag.consumeClick()) {
        return
      }

      moveDrag.onClick(id)
    },
    [moveDrag, resizeDrag]
  )
  const dayDates = useMemo(() => days.map((day) => day.date), [days])
  const previewStats = useMemo(() => {
    if (move) {
      return stats.map((stat) => (stat.id === move.id ? { ...stat, startAt: move.startAt } : stat))
    }

    if (resize) {
      return stats.map((stat) =>
        stat.id === resize.id
          ? { ...stat, startAt: resize.startAt, durationMinutes: resize.durationMinutes }
          : stat
      )
    }

    return stats
  }, [move, resize, stats])
  const layout = useMemo(
    () => layoutDays(resize ? previewStats : stats, dayDates),
    [dayDates, previewStats, resize, stats]
  )
  const previewLayout = useMemo(
    () => (moveDrag.draggingId ? layoutDays(previewStats, dayDates) : null),
    [dayDates, moveDrag.draggingId, previewStats]
  )
  const draggingStat = move
    ? previewStats.find((stat) => stat.id === move.id)
    : stats.find((stat) => stat.id === moveDrag.draggingId)
  const previewByDay = useMemo(
    () =>
      new Map(
        (draft ? splitByMidnight(draft.startAt, draft.durationMinutes) : []).map((segment) => [
          segment.date,
          segment,
        ])
      ),
    [draft]
  )
  const previewLabel = draft
    ? `${timePart(draft.startAt)} · ${format.duration(draft.durationMinutes)}`
    : ""

  const weekdayFormat = useMemo(
    () => new Intl.DateTimeFormat(i18n.language, { weekday: "short", timeZone: "UTC" }),
    [i18n.language]
  )
  const fallbackLabel = t("stats.calendar.untitled")
  const nowMinute = minutesOfDay(timePart(now))

  return (
    <div
      ref={scrollRef}
      className="relative min-h-0 min-w-0 flex-1 overflow-auto select-none"
      onScroll={handleScroll}
    >
      <div
        className="relative"
        style={{ width: columnWidth > 0 ? GUTTER_PX + CALENDAR_DAYS * columnWidth : "100%" }}
      >
        <div className="sticky top-0 z-30 border-b bg-background" style={{ height: HEADER_PX }}>
          <div
            className="sticky left-0 z-20 h-full border-r bg-background"
            style={{ width: GUTTER_PX }}
          />
          {columnWidth > 0
            ? days.map(({ index, date }) => (
                <div
                  key={date}
                  className="absolute top-0 flex h-full items-center justify-center gap-1.5 border-l"
                  style={{ left: GUTTER_PX + index * columnWidth, width: columnWidth }}
                >
                  <span className="text-xs text-muted-foreground capitalize">
                    {weekdayFormat.format(parseUtc(date))}
                  </span>
                  <span
                    className={cn(
                      "flex size-6 items-center justify-center rounded-full text-sm font-medium tabular-nums",
                      date === today && "bg-primary text-primary-foreground"
                    )}
                  >
                    {Number(date.slice(8))}
                  </span>
                </div>
              ))
            : null}
        </div>
        <div className="relative" style={{ height: 24 * HOUR_PX }}>
          <div className="sticky left-0 z-20 h-full border-r bg-background" style={{ width: GUTTER_PX }}>
            {Array.from({ length: 23 }, (_, index) => (
              <span
                key={index}
                className="absolute right-2 -translate-y-1/2 text-[11px] text-muted-foreground tabular-nums"
                style={{ top: (index + 1) * HOUR_PX }}
              >
                {String(index + 1).padStart(2, "0")}:00
              </span>
            ))}
          </div>
          {columnWidth > 0
            ? days.map(({ index, date }) => (
                <DayColumn
                  key={date}
                  day={date}
                  left={GUTTER_PX + index * columnWidth}
                  width={columnWidth}
                  segments={layout.get(date) ?? []}
                  nowMinute={date === today ? nowMinute : null}
                  previewSegment={previewByDay.get(date) ?? null}
                  previewLabel={previewLabel}
                  outlineSegments={
                    previewLayout?.get(date)?.filter((segment) => segment.stat.id === moveDrag.draggingId) ??
                    []
                  }
                  selectedId={selectedId}
                  categoryNames={categoryNames}
                  fallbackLabel={fallbackLabel}
                  colorOf={colorOf}
                  draggingId={moveDrag.draggingId}
                  onEventPointerDown={moveDrag.onPointerDown}
                  onResizePointerDown={resizeDrag.onPointerDown}
                  onSelect={handleSelect}
                  {...dragHandlers}
                />
              ))
            : null}
        </div>
      </div>
      {moveDrag.grab && draggingStat ? (
        <DragGhost
          grab={moveDrag.grab}
          label={eventLabel(
            draggingStat,
            draggingStat.categoryId ? categoryNames.get(draggingStat.categoryId) : undefined,
            fallbackLabel
          )}
          interval={`${timePart(draggingStat.startAt!)}–${timePart(endOf(draggingStat.startAt!, draggingStat.durationMinutes!))}`}
          color={colorOf(draggingStat.categoryId)}
        />
      ) : null}
    </div>
  )
}
