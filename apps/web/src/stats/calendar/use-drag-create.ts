import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react"

import { HOUR_PX } from "@/stats/calendar/event-block"
import { formatMinutes, joinLocal, MINUTES_PER_DAY, STEP_MINUTES } from "@/stats/stat-time"

export type DragPreview = { startAt: string; durationMinutes: number }

type DragState = {
  date: string
  anchor: number
  top: number
  moved: boolean
  last: DragPreview | null
}

const LAST_SLOT = MINUTES_PER_DAY - STEP_MINUTES

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

function minuteAt(clientY: number, top: number) {
  const minutes = ((clientY - top) / HOUR_PX) * 60
  return Math.floor(minutes / STEP_MINUTES) * STEP_MINUTES
}

function intervalOf(date: string, anchor: number, raw: number): DragPreview {
  const current = clamp(raw, 0, LAST_SLOT)
  const start = Math.min(anchor, current)
  const end = Math.max(anchor, current) + STEP_MINUTES

  return {
    startAt: joinLocal(date, formatMinutes(start)),
    durationMinutes: end - start,
  }
}

type DragCreateCallbacks = {
  /** The interval changed while the pointer is down. */
  onChange: (preview: DragPreview) => void
  /** The pointer was released. */
  onCommit: (preview: DragPreview) => void
  /** Escape or pointercancel aborted the gesture. */
  onCancel: () => void
}

/**
 * Picks a time interval by pressing on an empty spot of a day column (`data-day`), dragging and
 * releasing. A plain click creates nothing. The callbacks must be stable.
 */
export function useDragCreate({ onChange, onCommit, onCancel }: DragCreateCallbacks) {
  const drag = useRef<DragState | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  const abort = useCallback(() => {
    drag.current = null
    setIsDragging(false)
    onCancel()
  }, [onCancel])

  useEffect(() => {
    if (!isDragging) {
      return
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        abort()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [isDragging, abort])

  const handlePointerDown = useCallback((event: PointerEvent<HTMLElement>) => {
    const date = event.currentTarget.dataset.day
    if (
      !date ||
      event.button !== 0 ||
      event.pointerType === "touch" ||
      event.target !== event.currentTarget
    ) {
      return
    }

    // Keeps the focus where it is, so a name field of a pending event does not lose it on press.
    event.preventDefault()
    const top = event.currentTarget.getBoundingClientRect().top
    const anchor = clamp(minuteAt(event.clientY, top), 0, LAST_SLOT)
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { date, anchor, top, moved: false, last: null }
    setIsDragging(true)
  }, [])

  const handlePointerMove = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      const state = drag.current
      if (!state) {
        return
      }

      const raw = minuteAt(event.clientY, state.top)
      state.moved = state.moved || raw !== state.anchor
      if (!state.moved) {
        return
      }

      const preview = intervalOf(state.date, state.anchor, raw)
      if (
        preview.startAt !== state.last?.startAt ||
        preview.durationMinutes !== state.last.durationMinutes
      ) {
        state.last = preview
        onChange(preview)
      }
    },
    [onChange]
  )

  const handlePointerUp = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      const state = drag.current
      if (!state) {
        return
      }

      const raw = minuteAt(event.clientY, state.top)
      drag.current = null
      setIsDragging(false)

      // A plain click only drops the pending interval.
      if (state.moved || raw !== state.anchor) {
        onCommit(intervalOf(state.date, state.anchor, raw))
      } else {
        onCancel()
      }
    },
    [onCommit, onCancel]
  )

  return {
    onPointerDown: handlePointerDown,
    onPointerMove: handlePointerMove,
    onPointerUp: handlePointerUp,
    onPointerCancel: abort,
  }
}
