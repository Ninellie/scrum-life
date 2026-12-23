import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react"

import { HOUR_PX } from "@/stats/calendar/event-block"
import {
  dateToDays,
  fromAbsoluteMinutes,
  MAX_DURATION_MINUTES,
  MINUTES_PER_DAY,
  STEP_MINUTES,
} from "@/stats/stat-time"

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

function dayUnder(x: number, y: number) {
  const node = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-day]")
  if (!node?.dataset.day) {
    return null
  }

  return { date: node.dataset.day, top: node.getBoundingClientRect().top }
}

function slotOf(date: string, minute: number) {
  return dateToDays(date) * MINUTES_PER_DAY + clamp(minute, 0, LAST_SLOT)
}

function intervalOf(
  originDate: string,
  anchor: number,
  currentDate: string,
  currentMinute: number
): DragPreview {
  const origin = slotOf(originDate, anchor)
  const current = slotOf(currentDate, currentMinute)
  let start = Math.min(origin, current)
  let end = Math.max(origin, current) + STEP_MINUTES

  if (end - start > MAX_DURATION_MINUTES) {
    if (current >= origin) {
      end = start + MAX_DURATION_MINUTES
    } else {
      start = end - MAX_DURATION_MINUTES
    }
  }

  return {
    startAt: fromAbsoluteMinutes(start),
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
 * releasing. A plain click creates nothing. The drag can cross into neighbouring days.
 * The callbacks must be stable.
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

  const previewAt = useCallback((state: DragState, clientX: number, clientY: number) => {
    const day = dayUnder(clientX, clientY) ?? { date: state.date, top: state.top }
    const raw = minuteAt(clientY, day.top)
    return {
      day,
      raw,
      preview: intervalOf(state.date, state.anchor, day.date, raw),
    }
  }, [])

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

      const { day, raw, preview } = previewAt(state, event.clientX, event.clientY)
      state.moved = state.moved || raw !== state.anchor || day.date !== state.date
      if (!state.moved) {
        return
      }

      if (
        preview.startAt !== state.last?.startAt ||
        preview.durationMinutes !== state.last.durationMinutes
      ) {
        state.last = preview
        onChange(preview)
      }
    },
    [onChange, previewAt]
  )

  const handlePointerUp = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      const state = drag.current
      if (!state) {
        return
      }

      const { day, raw, preview } = previewAt(state, event.clientX, event.clientY)
      drag.current = null
      setIsDragging(false)

      // A plain click only drops the pending interval.
      if (state.moved || raw !== state.anchor || day.date !== state.date) {
        onCommit(preview)
      } else {
        onCancel()
      }
    },
    [onCommit, onCancel, previewAt]
  )

  return {
    onPointerDown: handlePointerDown,
    onPointerMove: handlePointerMove,
    onPointerUp: handlePointerUp,
    onPointerCancel: abort,
  }
}
