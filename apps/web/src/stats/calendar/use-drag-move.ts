import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react"

import { HOUR_PX } from "@/stats/calendar/event-block"
import {
  STEP_MINUTES,
  fromAbsoluteMinutes,
  toAbsoluteMinutes,
  dateToDays,
  MINUTES_PER_DAY,
} from "@/stats/stat-time"
import type { Stat } from "@/stats/use-stats"

type DragState = {
  stat: Stat
  grabOffset: number
  origin: string
  moved: boolean
  last: string | null
}

const LAST_MINUTE = MINUTES_PER_DAY - 1

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

export function minuteAt(clientY: number, top: number) {
  return clamp(((clientY - top) / HOUR_PX) * 60, 0, LAST_MINUTE)
}

function snap(minutes: number) {
  return Math.round(minutes / STEP_MINUTES) * STEP_MINUTES
}

export function dayUnder(x: number, y: number) {
  const node = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-day]")
  if (!node?.dataset.day) {
    return null
  }

  return { date: node.dataset.day, top: node.getBoundingClientRect().top }
}

export type DragGrab = {
  grabX: number
  grabY: number
  width: number
  height: number
  x: number
  y: number
}

type DragMoveCallbacks = {
  onPreview: (id: string, startAt: string | null) => void
  onCommit: (stat: Stat, startAt: string) => void
  onSelect: (id: string) => void
}

/** Moves an event by dragging its card. Duration stays; start snaps to 15 minutes. */
export function useDragMove({ onPreview, onCommit, onSelect }: DragMoveCallbacks) {
  const drag = useRef<DragState | null>(null)
  const suppressClick = useRef(false)
  const callbacks = useRef({ onPreview, onCommit, onSelect })
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [grab, setGrab] = useState<DragGrab | null>(null)

  useEffect(() => {
    callbacks.current = { onPreview, onCommit, onSelect }
  }, [onPreview, onCommit, onSelect])

  const clear = useCallback((id: string | null) => {
    drag.current = null
    setDraggingId(null)
    setGrab(null)
    if (id) {
      callbacks.current.onPreview(id, null)
    }
  }, [])

  useEffect(() => {
    if (!draggingId) {
      return
    }

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && drag.current) {
        event.preventDefault()
        clear(drag.current.stat.id ?? null)
      }
    }

    function onMove(event: PointerEvent) {
      const state = drag.current
      if (!state) {
        return
      }

      const day = dayUnder(event.clientX, event.clientY)
      if (!day) {
        return
      }

      const pointer = dateToDays(day.date) * MINUTES_PER_DAY + minuteAt(event.clientY, day.top)
      const startAt = fromAbsoluteMinutes(snap(pointer - state.grabOffset))
      if (startAt === state.origin) {
        if (state.moved) {
          state.moved = false
          state.last = null
          callbacks.current.onPreview(state.stat.id!, null)
        }
        return
      }

      state.moved = true
      if (startAt !== state.last) {
        state.last = startAt
        callbacks.current.onPreview(state.stat.id!, startAt)
      }
    }

    function onUp() {
      const state = drag.current
      if (!state) {
        return
      }

      const next = state.moved ? state.last : null
      suppressClick.current = state.moved
      clear(state.stat.id ?? null)
      if (next && next !== state.origin) {
        callbacks.current.onCommit(state.stat, next)
      }
    }

    window.addEventListener("keydown", onKey)
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
    window.addEventListener("pointercancel", onUp)
    return () => {
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
      window.removeEventListener("pointercancel", onUp)
    }
  }, [draggingId, clear])

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>, stat: Stat) => {
      if (event.button !== 0 || event.pointerType === "touch" || !stat.id || !stat.startAt) {
        return
      }

      const column = event.currentTarget.closest<HTMLElement>("[data-day]")
      const date = column?.dataset.day
      if (!column || !date) {
        return
      }

      event.preventDefault()
      event.stopPropagation()
      suppressClick.current = false
      const visual = event.currentTarget.firstElementChild
      const rect = (
        visual instanceof HTMLElement ? visual : event.currentTarget
      ).getBoundingClientRect()
      const pointer =
        dateToDays(date) * MINUTES_PER_DAY +
        minuteAt(event.clientY, column.getBoundingClientRect().top)
      drag.current = {
        stat,
        grabOffset: pointer - toAbsoluteMinutes(stat.startAt),
        origin: stat.startAt,
        moved: false,
        last: null,
      }
      setGrab({
        grabX: event.clientX - rect.left,
        grabY: event.clientY - rect.top,
        width: rect.width,
        height: rect.height,
        x: event.clientX,
        y: event.clientY,
      })
      setDraggingId(stat.id)
      callbacks.current.onSelect(stat.id)
    },
    []
  )

  const onClick = useCallback((id: string) => {
    if (suppressClick.current) {
      suppressClick.current = false
      return
    }

    callbacks.current.onSelect(id)
  }, [])

  return { draggingId, grab, onPointerDown, onClick }
}
