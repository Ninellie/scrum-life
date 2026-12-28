import { useEffect, useLayoutEffect, useRef, type PointerEvent } from "react"
import { useTranslation } from "react-i18next"
import { Link } from "react-router"

import { cn } from "@/lib/utils"
import {
  addDays,
  diffDays,
  formatSprintDate,
  formatSprintMonth,
  formatSprintRange,
  getSprintLengthDays,
  getSprintStatus,
  todayUtc,
} from "@/sprints/sprint-utils"
import type { Sprint } from "@/sprints/use-sprints"

const DAY_PX = 28
const PAD_DAYS = 28
const DRAG_THRESHOLD_PX = 4
const LOAD_MORE_PX = 240

function utcWeekday(date: string) {
  return new Date(`${date}T00:00:00Z`).getUTCDay()
}

function eachDay(from: string, to: string) {
  const days: string[] = []
  for (let date = from; date <= to; date = addDays(date, 1)) {
    days.push(date)
  }
  return days
}

type SprintTimelineProps = {
  sprints: Sprint[]
  hasMore: boolean
  loadingMore: boolean
  onLoadMore: () => void
}

export function SprintTimeline({
  sprints,
  hasMore,
  loadingMore,
  onLoadMore,
}: SprintTimelineProps) {
  const { i18n, t } = useTranslation()
  const scrollRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef({
    active: false,
    startX: 0,
    startScroll: 0,
    moved: false,
  })
  const rangeStartRef = useRef<string | null>(null)
  const centeredRef = useRef(false)

  const ordered = sprints.toSorted((a, b) => a.startDate!.localeCompare(b.startDate!))
  const today = todayUtc()
  const firstDate = ordered[0]!.startDate! < today ? ordered[0]!.startDate! : today
  const lastSprintEnd = ordered.reduce(
    (latest, sprint) => (sprint.endDate! > latest ? sprint.endDate! : latest),
    ordered[0]!.endDate!
  )
  const lastDate = lastSprintEnd > today ? lastSprintEnd : today
  const rangeStart = addDays(firstDate, -PAD_DAYS)
  const rangeEnd = addDays(lastDate, PAD_DAYS)
  const days = eachDay(rangeStart, rangeEnd)
  const trackWidth = days.length * DAY_PX
  const todayOffset = diffDays(rangeStart, today)

  useLayoutEffect(() => {
    const node = scrollRef.current
    if (!node) {
      return
    }

    const previousStart = rangeStartRef.current
    if (previousStart && previousStart !== rangeStart) {
      node.scrollLeft += diffDays(rangeStart, previousStart) * DAY_PX
      rangeStartRef.current = rangeStart
      return
    }

    rangeStartRef.current = rangeStart
    if (!centeredRef.current) {
      node.scrollLeft = Math.max(0, todayOffset * DAY_PX - node.clientWidth / 2)
      centeredRef.current = true
    }
  }, [rangeStart, todayOffset])

  useEffect(() => {
    const node = scrollRef.current
    if (!node) {
      return
    }

    const scroller = node

    function onWheel(event: WheelEvent) {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) {
        return
      }

      event.preventDefault()
      scroller.scrollLeft += event.deltaY
    }

    scroller.addEventListener("wheel", onWheel, { passive: false })
    return () => scroller.removeEventListener("wheel", onWheel)
  }, [])

  function maybeLoadMore() {
    const node = scrollRef.current
    if (!node || !hasMore || loadingMore) {
      return
    }

    if (node.scrollLeft <= LOAD_MORE_PX) {
      onLoadMore()
    }
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || event.pointerType !== "mouse") {
      return
    }

    const node = scrollRef.current
    if (!node) {
      return
    }

    dragRef.current = {
      active: true,
      startX: event.clientX,
      startScroll: node.scrollLeft,
      moved: false,
    }
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current
    const node = scrollRef.current
    if (!drag.active || !node) {
      return
    }

    const dx = event.clientX - drag.startX
    if (!drag.moved && Math.abs(dx) <= DRAG_THRESHOLD_PX) {
      return
    }

    if (!drag.moved) {
      drag.moved = true
      node.setPointerCapture(event.pointerId)
    }

    node.scrollLeft = drag.startScroll - dx
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    const node = scrollRef.current
    dragRef.current.active = false
    if (node?.hasPointerCapture(event.pointerId)) {
      node.releasePointerCapture(event.pointerId)
    }
    maybeLoadMore()
  }

  return (
    <div
      ref={scrollRef}
      className="w-full min-w-0 cursor-grab overflow-x-auto overflow-y-hidden active:cursor-grabbing"
      aria-label={t("sprints.timeline")}
      onScroll={maybeLoadMore}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onClickCapture={(event) => {
        if (!dragRef.current.moved) {
          return
        }

        event.preventDefault()
        event.stopPropagation()
        dragRef.current.moved = false
      }}
    >
      <div className="relative select-none" style={{ width: trackWidth }}>
        <div className="relative h-6">
          {days.map((date, index) =>
            date.endsWith("-01") || index === 0 ? (
              <span
                key={`month-${date}`}
                className="absolute top-0 text-xs text-muted-foreground"
                style={{ left: index * DAY_PX }}
              >
                {formatSprintMonth(date, i18n.language)}
              </span>
            ) : null
          )}
        </div>
        <div className="relative h-24">
          {days.map((date, index) => {
            const monday = utcWeekday(date) === 1
            return (
              <div
                key={date}
                className={cn(
                  "absolute top-0 bottom-0 border-l",
                  monday ? "border-border" : "border-border/40"
                )}
                style={{ left: index * DAY_PX, width: DAY_PX }}
              >
                {monday ? (
                  <span className="absolute top-0 left-1 whitespace-nowrap text-[10px] text-muted-foreground">
                    {formatSprintDate(date, i18n.language)}
                  </span>
                ) : null}
              </div>
            )
          })}
          <div
            className="absolute top-0 bottom-0 z-10 w-px bg-primary"
            style={{ left: todayOffset * DAY_PX + DAY_PX / 2 }}
          />
          {ordered.map((sprint) => {
            const offset = diffDays(rangeStart, sprint.startDate!)
            const length = getSprintLengthDays(sprint)
            const current = getSprintStatus(sprint) === "current"

            return (
              <Link
                key={sprint.id}
                to={`/sprints/${sprint.id}`}
                draggable={false}
                aria-label={formatSprintRange(sprint, i18n.language)}
                className={cn(
                  "absolute top-7 bottom-2 z-20 flex min-w-0 flex-col justify-between overflow-hidden rounded-xl bg-card px-2 py-1.5 text-xs shadow-md ring-1 ring-foreground/10 transition-colors hover:bg-muted",
                  current && "bg-primary/15 ring-primary/40 hover:bg-primary/20"
                )}
                style={{
                  left: offset * DAY_PX,
                  width: length * DAY_PX,
                }}
              >
                <span className="truncate font-medium">
                  {formatSprintDate(sprint.startDate!, i18n.language)}
                </span>
                <span className="truncate text-muted-foreground">
                  {formatSprintDate(sprint.endDate!, i18n.language)}
                </span>
              </Link>
            )
          })}
        </div>
      </div>
    </div>
  )
}
