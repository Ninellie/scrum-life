import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react"

import { HOUR_PX } from "@/stats/calendar/event-block"
import {
  MAX_DURATION_MINUTES,
  MINUTES_PER_DAY,
  STEP_MINUTES,
  dateToDays,
  fromAbsoluteMinutes,
  toAbsoluteMinutes,
} from "@/stats/stat-time"
import type { Stat } from "@/stats/use-stats"

export type ResizeEdge = "start" | "end"

export type ResizePreview = {
  id: string
  startAt: string
  durationMinutes: number
}

type DragState = {
  stat: Stat
  edge: ResizeEdge
  originStart: string
  originDuration: number
  moved: boolean
  last: ResizePreview | null
}

const LAST_MINUTE = MINUTES_PER_DAY - 1

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

function minuteAt(clientY: number, top: number) {
  return clamp(((clientY - top) / HOUR_PX) * 60, 0, LAST_MINUTE)
}

function snap(minutes: number) {
  return Math.round(minutes / STEP_MINUTES) * STEP_MINUTES
}

function dayUnder(x: number, y: number) {
  const node = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-day]")
  if (node?.dataset.day) {
    return { date: node.dataset.day, top: node.getBoundingClientRect().top }
  }

  for (const day of document.querySelectorAll<HTMLElement>("[data-day]")) {
    const rect = day.getBoundingClientRect()
    if (day.dataset.day && x >= rect.left && x < rect.right) {
      return { date: day.dataset.day, top: rect.top }
    }
  }

  return null
}

function resized(stat: Stat, edge: ResizeEdge, pointer: number): ResizePreview {
  const start = toAbsoluteMinutes(stat.startAt!)
  const end = start + stat.durationMinutes!

  if (edge === "end") {
    const nextEnd = clamp(snap(pointer), start + STEP_MINUTES, start + MAX_DURATION_MINUTES)
    return {
      id: stat.id!,
      startAt: stat.startAt!,
      durationMinutes: nextEnd - start,
    }
  }

  const nextStart = clamp(snap(pointer), end - MAX_DURATION_MINUTES, end - STEP_MINUTES)
  return {
    id: stat.id!,
    startAt: fromAbsoluteMinutes(nextStart),
    durationMinutes: end - nextStart,
  }
}

type DragResizeCallbacks = {
  onPreview: (preview: ResizePreview | null) => void
  onCommit: (stat: Stat, startAt: string, durationMinutes: number) => void
  onSelect: (id: string) => void
}

/** Resizes an event by dragging its top or bottom edge. Times snap to 15 minutes. */
export function useDragResize({ onPreview, onCommit, onSelect }: DragResizeCallbacks) {
  const drag = useRef<DragState | null>(null)
  const suppressClick = useRef(false)
  const callbacks = useRef({ onPreview, onCommit, onSelect })
  const [resizingId, setResizingId] = useState<string | null>(null)

  useEffect(() => {
    callbacks.current = { onPreview, onCommit, onSelect }
  }, [onPreview, onCommit, onSelect])

  const clear = useCallback((id: string | null) => {
    drag.current = null
    setResizingId(null)
    document.body.style.cursor = ""
    if (id) {
      callbacks.current.onPreview(null)
    }
  }, [])

  useEffect(() => {
    if (!resizingId) {
      return
    }

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && drag.current) {
        event.preventDefault()
        event.stopImmediatePropagation()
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
      const next = resized(state.stat, state.edge, pointer)
      if (next.startAt === state.originStart && next.durationMinutes === state.originDuration) {
        if (state.moved) {
          state.moved = false
          state.last = null
          callbacks.current.onPreview(null)
        }
        return
      }

      state.moved = true
      if (
        next.startAt !== state.last?.startAt ||
        next.durationMinutes !== state.last.durationMinutes
      ) {
        state.last = next
        callbacks.current.onPreview(next)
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
      if (
        next &&
        (next.startAt !== state.originStart || next.durationMinutes !== state.originDuration)
      ) {
        callbacks.current.onCommit(state.stat, next.startAt, next.durationMinutes)
      }
    }

    window.addEventListener("keydown", onKey, true)
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
    window.addEventListener("pointercancel", onUp)
    return () => {
      window.removeEventListener("keydown", onKey, true)
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
      window.removeEventListener("pointercancel", onUp)
    }
  }, [resizingId, clear])

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>, stat: Stat, edge: ResizeEdge) => {
      if (
        event.button !== 0 ||
        event.pointerType === "touch" ||
        !stat.id ||
        !stat.startAt ||
        !stat.durationMinutes
      ) {
        return
      }

      event.preventDefault()
      event.stopPropagation()
      suppressClick.current = false
      drag.current = {
        stat,
        edge,
        originStart: stat.startAt,
        originDuration: stat.durationMinutes,
        moved: false,
        last: null,
      }
      document.body.style.cursor = "ns-resize"
      setResizingId(stat.id)
      callbacks.current.onSelect(stat.id)
    },
    []
  )

  const consumeClick = useCallback(() => {
    if (!suppressClick.current) {
      return false
    }

    suppressClick.current = false
    return true
  }, [])

  return { resizingId, onPointerDown, consumeClick }
}
