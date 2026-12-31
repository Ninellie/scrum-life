import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react"

import { HOUR_PX } from "@/stats/calendar/event-block"
import type { DragPreview } from "@/stats/calendar/use-drag-create"
import { dayUnder, minuteAt, type DragGrab } from "@/stats/calendar/use-drag-move"
import {
  DEFAULT_DURATION_MINUTES,
  formatMinutes,
  joinLocal,
  MINUTES_PER_DAY,
  snapToStep,
  STEP_MINUTES,
} from "@/stats/stat-time"
import type { Task } from "@/tasks/use-tasks"

const GHOST_WIDTH_PX = 176
const GRAB_X_PX = 20
const GRAB_Y_PX = 12
const GRAB_MINUTES = (GRAB_Y_PX / HOUR_PX) * 60

function previewAt(clientX: number, clientY: number): DragPreview | null {
  const day = dayUnder(clientX, clientY)
  if (!day) {
    return null
  }

  const minute = snapToStep(minuteAt(clientY, day.top) - GRAB_MINUTES)
  const start = Math.min(Math.max(minute, 0), MINUTES_PER_DAY - STEP_MINUTES)
  return {
    startAt: joinLocal(day.date, formatMinutes(start)),
    durationMinutes: DEFAULT_DURATION_MINUTES,
  }
}

/** Drags a task from the list onto a day column; releasing it there reports the time of the new event. */
export function useDragTask(onDrop: (task: Task, target: DragPreview) => void) {
  const [drag, setDrag] = useState<{ task: Task; grab: DragGrab } | null>(null)
  const [preview, setPreview] = useState<DragPreview | null>(null)
  const targetRef = useRef<DragPreview | null>(null)
  const onDropRef = useRef(onDrop)

  useEffect(() => {
    onDropRef.current = onDrop
  }, [onDrop])

  useEffect(() => {
    if (!drag) {
      return
    }

    const { task } = drag

    function finish(target: DragPreview | null) {
      targetRef.current = null
      setPreview(null)
      setDrag(null)
      if (target) {
        onDropRef.current(task, target)
      }
    }

    function onMove(event: PointerEvent) {
      const next = previewAt(event.clientX, event.clientY)
      if (next?.startAt !== targetRef.current?.startAt) {
        targetRef.current = next
        setPreview(next)
      }
    }

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault()
        event.stopImmediatePropagation()
        finish(null)
      }
    }

    const onUp = () => finish(targetRef.current)
    const onCancel = () => finish(null)

    document.body.style.cursor = "grabbing"
    window.addEventListener("keydown", onKey, true)
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
    window.addEventListener("pointercancel", onCancel)
    return () => {
      document.body.style.cursor = ""
      window.removeEventListener("keydown", onKey, true)
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
      window.removeEventListener("pointercancel", onCancel)
    }
  }, [drag])

  const onPointerDown = useCallback((event: ReactPointerEvent<HTMLElement>, task: Task) => {
    if (event.button !== 0 || event.pointerType === "touch") {
      return
    }

    event.preventDefault()
    setDrag({
      task,
      grab: {
        grabX: GRAB_X_PX,
        grabY: GRAB_Y_PX,
        width: GHOST_WIDTH_PX,
        height: (DEFAULT_DURATION_MINUTES / 60) * HOUR_PX,
        x: event.clientX,
        y: event.clientY,
      },
    })
  }, [])

  return { drag, preview, onPointerDown }
}
