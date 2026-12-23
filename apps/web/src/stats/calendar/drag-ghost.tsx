import { useEffect, useRef } from "react"

import { EventFace } from "@/stats/calendar/event-block"
import type { DragGrab } from "@/stats/calendar/use-drag-move"

type DragGhostProps = {
  grab: DragGrab
  label: string
  interval: string
  color: string
}

export function DragGhost({ grab, label, interval, color }: DragGhostProps) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function onMove(event: PointerEvent) {
      const node = ref.current
      if (!node) {
        return
      }

      node.style.transform = `translate(${event.clientX - grab.grabX}px, ${event.clientY - grab.grabY}px)`
    }

    window.addEventListener("pointermove", onMove)
    return () => window.removeEventListener("pointermove", onMove)
  }, [grab.grabX, grab.grabY])

  return (
    <div
      ref={ref}
      className="pointer-events-none fixed top-0 left-0 z-50 opacity-60"
      style={{
        width: grab.width,
        height: grab.height,
        transform: `translate(${grab.x - grab.grabX}px, ${grab.y - grab.grabY}px)`,
      }}
    >
      <EventFace label={label} interval={interval} color={color} height={grab.height} />
    </div>
  )
}
