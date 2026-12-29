import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react"
import { createPortal } from "react-dom"
import { useTranslation } from "react-i18next"

import { CollapsibleChartCard } from "@/charts/collapsible-chart-card"
import { metricTitleKey } from "@/charts/catalog"
import type { ChartCurve, ChartPresetItem, ChartSize, ChartSplit, XScale } from "@/charts/types"
import type { PresetPage } from "@/charts/use-page-preset"

type InsertAt = { id: string; before: boolean } | { end: true }

type DragState = {
  id: string
  pointerX: number
  pointerY: number
  insert: InsertAt | null
  keyboard: boolean
}

type ChartsPanelProps = {
  page: PresetPage
  charts: ChartPresetItem[]
  renderChart: (chart: ChartPresetItem, size: "preview" | "full") => ReactNode
  onReorder: (charts: ChartPresetItem[]) => void
  onChangeSize: (id: string, size: ChartSize) => void
  onRemove: (id: string) => void
  onChangeScale: (id: string, scale: XScale) => void
  onChangeCurve: (id: string, curve: ChartCurve) => void
  onChangeShowValues: (id: string, showValues: boolean) => void
  onChangeSplit?: (id: string, split: ChartSplit) => void
}

function sameOrder(a: ChartPresetItem[], b: ChartPresetItem[]) {
  return a.length === b.length && a.every((chart, index) => chart.id === b[index]?.id)
}

function moveChart(charts: ChartPresetItem[], id: string, insert: InsertAt): ChartPresetItem[] {
  const moving = charts.find((chart) => chart.id === id)
  if (!moving) {
    return charts
  }

  const rest = charts.filter((chart) => chart.id !== id)
  if ("end" in insert) {
    return [...rest, moving]
  }

  const index = rest.findIndex((chart) => chart.id === insert.id)
  if (index < 0) {
    return charts
  }

  const at = insert.before ? index : index + 1
  return [...rest.slice(0, at), moving, ...rest.slice(at)]
}

function cardElements(root: HTMLElement) {
  return [...root.querySelectorAll<HTMLElement>("[data-chart-id]")]
}

function pickInsert(root: HTMLElement, x: number, y: number, draggingId: string): InsertAt | null {
  const cards = cardElements(root).filter((card) => card.dataset.chartId !== draggingId)
  if (cards.length === 0) {
    return { end: true }
  }

  const first = cards[0]!.getBoundingClientRect()
  const last = cards[cards.length - 1]!.getBoundingClientRect()
  if (y < first.top) {
    return { id: cards[0]!.dataset.chartId!, before: true }
  }
  if (y > last.bottom) {
    return { end: true }
  }

  let best: { card: HTMLElement; dist: number } | null = null
  for (const card of cards) {
    const rect = card.getBoundingClientRect()
    const dx = x < rect.left ? rect.left - x : x > rect.right ? x - rect.right : 0
    const dy = y < rect.top ? rect.top - y : y > rect.bottom ? y - rect.bottom : 0
    const dist = dx * dx + dy * dy
    if (!best || dist < best.dist) {
      best = { card, dist }
    }
  }

  if (!best) {
    return { end: true }
  }

  const rect = best.card.getBoundingClientRect()
  const siblings = cards.filter((card) => {
    const other = card.getBoundingClientRect()
    return Math.abs(other.top - rect.top) < 8
  })
  const inRow = siblings.length > 1
  const before = inRow ? x < rect.left + rect.width / 2 : y < rect.top + rect.height / 2
  return { id: best.card.dataset.chartId!, before }
}

function insertLineStyle(root: HTMLElement, insert: InsertAt | null) {
  if (!insert) {
    return null
  }

  const cards = cardElements(root)
  if (cards.length === 0) {
    return null
  }

  const rootRect = root.getBoundingClientRect()
  if ("end" in insert) {
    const last = cards[cards.length - 1]!.getBoundingClientRect()
    return {
      left: last.left - rootRect.left,
      top: last.bottom - rootRect.top + 6,
      width: last.width,
      height: 2,
    }
  }

  const target = cards.find((card) => card.dataset.chartId === insert.id)
  if (!target) {
    return null
  }

  const rect = target.getBoundingClientRect()
  const siblings = cards.filter((card) => {
    const other = card.getBoundingClientRect()
    return Math.abs(other.top - rect.top) < 8
  })
  if (siblings.length > 1) {
    return {
      left: (insert.before ? rect.left : rect.right) - rootRect.left - 1,
      top: rect.top - rootRect.top,
      width: 2,
      height: rect.height,
    }
  }

  return {
    left: rect.left - rootRect.left,
    top: (insert.before ? rect.top : rect.bottom) - rootRect.top - 1,
    width: rect.width,
    height: 2,
  }
}

function sameInsert(a: InsertAt | null, b: InsertAt | null) {
  if (!a || !b) return a === b
  if ("end" in a || "end" in b) return "end" in a && "end" in b
  return a.id === b.id && a.before === b.before
}

function scrollParent(node: HTMLElement | null) {
  let current = node?.parentElement ?? null
  while (current) {
    const style = getComputedStyle(current)
    if (/(auto|scroll)/.test(style.overflowY) && current.scrollHeight > current.clientHeight) {
      return current
    }
    current = current.parentElement
  }

  return document.scrollingElement as HTMLElement | null
}

export function ChartsPanel({
  page,
  charts,
  renderChart,
  onReorder,
  onChangeSize,
  onRemove,
  onChangeScale,
  onChangeCurve,
  onChangeShowValues,
  onChangeSplit,
}: ChartsPanelProps) {
  const { t } = useTranslation()
  const rootRef = useRef<HTMLDivElement>(null)
  const ghostRef = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<DragState | null>(null)
  const [line, setLine] = useState<{
    left: number
    top: number
    width: number
    height: number
  } | null>(null)

  const titleOf = useCallback(
    (chart: ChartPresetItem) => t(metricTitleKey(page, chart.metric)),
    [page, t]
  )

  const finishDrag = useCallback(
    (commit: boolean) => {
      if (commit && drag?.insert) {
        const next = moveChart(charts, drag.id, drag.insert)
        if (!sameOrder(next, charts)) {
          onReorder(next)
        }
      }

      setDrag(null)
      setLine(null)
    },
    [charts, drag, onReorder]
  )

  useEffect(() => {
    if (!drag || drag.keyboard) {
      return
    }

    function onMove(event: globalThis.PointerEvent) {
      const root = rootRef.current
      if (!root) {
        return
      }

      const scroller = scrollParent(root)
      if (scroller) {
        const rect = scroller.getBoundingClientRect()
        if (event.clientY < rect.top + 48) {
          scroller.scrollTop -= 16
        } else if (event.clientY > rect.bottom - 48) {
          scroller.scrollTop += 16
        }
      }

      // The ghost follows the pointer directly, without a React render.
      if (ghostRef.current) {
        ghostRef.current.style.left = `${event.clientX + 12}px`
        ghostRef.current.style.top = `${event.clientY + 12}px`
      }

      setDrag((current) => {
        if (!current) {
          return current
        }

        const insert = pickInsert(root, event.clientX, event.clientY, current.id)
        return sameInsert(insert, current.insert) ? current : { ...current, insert }
      })
    }

    function onUp(event: globalThis.PointerEvent) {
      const root = rootRef.current
      if (!root) {
        finishDrag(false)
        return
      }

      const rect = root.getBoundingClientRect()
      const inside =
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top &&
        event.clientY <= rect.bottom
      finishDrag(inside)
    }

    function onCancel() {
      finishDrag(false)
    }

    function onKey(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        finishDrag(false)
      }
    }

    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
    window.addEventListener("pointercancel", onCancel)
    window.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
      window.removeEventListener("pointercancel", onCancel)
      window.removeEventListener("keydown", onKey)
    }
  }, [drag, finishDrag])

  function startPointerDrag(chart: ChartPresetItem, event: PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) {
      return
    }

    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    setDrag({
      id: chart.id,
      pointerX: event.clientX,
      pointerY: event.clientY,
      insert: null,
      keyboard: false,
    })
  }

  function onGripKeyDown(chart: ChartPresetItem, event: KeyboardEvent<HTMLButtonElement>) {
    const index = charts.findIndex((item) => item.id === chart.id)
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault()
      if (!drag) {
        setDrag({
          id: chart.id,
          pointerX: 0,
          pointerY: 0,
          insert: { id: chart.id, before: true },
          keyboard: true,
        })
        return
      }

      if (drag.keyboard && drag.id === chart.id) {
        finishDrag(true)
      }
      return
    }

    if (!drag?.keyboard || drag.id !== chart.id) {
      return
    }

    if (event.key === "Escape") {
      event.preventDefault()
      finishDrag(false)
      return
    }

    if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault()
      const target = charts[Math.max(0, index - 1)]
      if (target) {
        setDrag({ ...drag, insert: { id: target.id, before: true } })
      }
    }

    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault()
      const target = charts[Math.min(charts.length - 1, index + 1)]
      if (target) {
        setDrag({ ...drag, insert: { id: target.id, before: false } })
      }
    }
  }

  useEffect(() => {
    const root = rootRef.current
    if (!drag || !root) {
      setLine(null)
      return
    }

    setLine(insertLineStyle(root, drag.insert))
  }, [drag])

  // Same element references while dragging, so React skips re-rendering the charts.
  const bodies = useMemo(
    () =>
      new Map(
        charts.map((chart) => [
          chart.id,
          renderChart(chart, chart.size === "small" ? "preview" : "full"),
        ])
      ),
    [charts, renderChart]
  )

  if (charts.length === 0) {
    return null
  }

  const draggingChart = drag ? charts.find((chart) => chart.id === drag.id) : undefined

  return (
    <div ref={rootRef} className="relative flex flex-wrap items-start gap-4">
      {charts.map((chart) => (
        <CollapsibleChartCard
          key={chart.id}
          chart={chart}
          title={titleOf(chart)}
          canReorder={charts.length >= 2}
          dragging={drag?.id === chart.id}
          onChangeSize={(size) => onChangeSize(chart.id, size)}
          onRemove={() => onRemove(chart.id)}
          canSplit={
            chart.type === "line" &&
            Boolean(onChangeSplit) &&
            (page === "stats" || chart.metric !== "balance")
          }
          splits={page === "wallet" ? ["none", "category", "place"] : ["none", "category"]}
          onChangeScale={(scale) => onChangeScale(chart.id, scale)}
          onChangeCurve={(curve) => onChangeCurve(chart.id, curve)}
          onChangeShowValues={(showValues) => onChangeShowValues(chart.id, showValues)}
          onChangeSplit={(split) => onChangeSplit?.(chart.id, split)}
          onGripPointerDown={(event) => startPointerDrag(chart, event)}
          onGripKeyDown={(event) => onGripKeyDown(chart, event)}
        >
          {bodies.get(chart.id)}
        </CollapsibleChartCard>
      ))}
      {line ? (
        <div
          className="pointer-events-none absolute z-20 bg-primary"
          style={{ left: line.left, top: line.top, width: line.width, height: line.height }}
        />
      ) : null}
      {drag && draggingChart && !drag.keyboard
        ? createPortal(
            <div
              ref={ghostRef}
              className="pointer-events-none fixed z-50 rounded-lg bg-popover px-3 py-1.5 text-sm shadow-lg ring-1 ring-foreground/10"
              style={{ left: drag.pointerX + 12, top: drag.pointerY + 12 }}
            >
              {t(`charts.type.${draggingChart.type}`)} · {titleOf(draggingChart)}
            </div>,
            document.body
          )
        : null}
    </div>
  )
}
