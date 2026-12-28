import { useId, useLayoutEffect, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { Cell, Label, Pie, PieChart, Sector, type PieSectorShapeProps } from "recharts"
import { ChartLegendList } from "@/charts/chart-legend"
import type { ChartSize, SliceDatum } from "@/charts/types"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"

const CHART_CONFIG: ChartConfig = {}
const EMPTY_SLICES = [{ id: "empty", weight: 1 }]
const MAX_SEGMENTS = 11
const MAX_LABELS = 7
const MIN_LABEL_SHARE = 0.03
const OTHER_COLOR = "var(--muted-foreground)"

type PreparedSlice = SliceDatum & { weight: number }

type LabelProps = {
  id: string
  x: number
  y: number
  textAnchor: "start" | "middle" | "end"
  percent: number
  value: number
}

type LabelLineProps = {
  id: string
  points: { x: number; y: number }[]
}

type DonutCardProps = {
  slices: SliceDatum[]
  size: ChartSize
  centerValue: string
  centerLabel: string
  centerNegative?: boolean
  formatValue: (value: number) => string
  formatLabel?: (slice: SliceDatum, percent: number) => string
}

const CENTER_TEXT_MIN_SCALE = 0.45
const CENTER_TEXT_STEP = 0.05
const DONUT_HIT_PAD_MIN = 16
const DONUT_HIT_PAD_RATIO = 1.6
const DONUT_HOVER_HIGHLIGHT = "color-mix(in oklch, white 22%, transparent)"

function donutHitPad(innerRadius: number, outerRadius: number) {
  return Math.max(DONUT_HIT_PAD_MIN, (outerRadius - innerRadius) * DONUT_HIT_PAD_RATIO)
}

function applyDonutFocus(
  root: HTMLElement | null,
  focusedId: string | null,
  activeId: string | null,
) {
  if (!root) {
    return
  }

  root.classList.toggle("chart-focus-on", focusedId != null)

  for (const node of root.querySelectorAll<SVGElement>("[data-slice-id]")) {
    const active = activeId != null && node.dataset.sliceId === activeId
    node.classList.add("chart-focus-target")
    node.classList.toggle("chart-focus-active", active)
    node.classList.remove("chart-focus-dimmed")
  }
}

function stampDonutSliceIds(root: HTMLElement | null, slices: PreparedSlice[]) {
  if (!root) {
    return
  }

  const sectors = root.querySelectorAll<SVGGElement>(".recharts-pie-sector")
  slices.forEach((slice, index) => {
    const sector = sectors[index]
    if (!sector) {
      return
    }

    for (const path of sector.querySelectorAll<SVGPathElement>("path")) {
      path.dataset.sliceId = slice.id
      path.classList.add("chart-focus-target")
    }
  })
}

function DonutSectorShape({
  cx = 0,
  cy = 0,
  innerRadius = 0,
  outerRadius = 0,
  startAngle = 0,
  endAngle = 0,
  isActive = false,
  cornerRadius,
  ...props
}: PieSectorShapeProps) {
  const pad = donutHitPad(innerRadius, outerRadius)

  return (
    <g>
      <Sector
        cx={cx}
        cy={cy}
        innerRadius={Math.max(0, innerRadius - pad)}
        outerRadius={outerRadius + pad}
        startAngle={startAngle}
        endAngle={endAngle}
        fill="transparent"
        stroke="none"
      />
      <Sector
        {...props}
        cx={cx}
        cy={cy}
        innerRadius={innerRadius}
        outerRadius={outerRadius}
        startAngle={startAngle}
        endAngle={endAngle}
        cornerRadius={cornerRadius}
        pointerEvents="none"
      />
      {isActive ? (
        <Sector
          cx={cx}
          cy={cy}
          innerRadius={innerRadius}
          outerRadius={outerRadius}
          startAngle={startAngle}
          endAngle={endAngle}
          cornerRadius={cornerRadius}
          fill={DONUT_HOVER_HIGHLIGHT}
          stroke="none"
          pointerEvents="none"
        />
      ) : null}
    </g>
  )
}

function centerTextBase(size: ChartSize) {
  if (size === "small") {
    return { value: 12, label: 10 }
  }

  if (size === "medium") {
    return { value: 16, label: 12 }
  }

  return { value: 32, label: 14 }
}

function textWidth(node: HTMLSpanElement, text: string, fontSize: number) {
  const source = getComputedStyle(node)
  const probe = document.createElement("span")
  probe.textContent = text
  probe.style.position = "absolute"
  probe.style.left = "-9999px"
  probe.style.top = "0"
  probe.style.whiteSpace = "nowrap"
  probe.style.visibility = "hidden"
  probe.style.fontFamily = source.fontFamily
  probe.style.fontWeight = source.fontWeight
  probe.style.fontSize = `${fontSize}px`
  probe.style.letterSpacing = source.letterSpacing
  probe.style.fontVariantNumeric = source.fontVariantNumeric
  document.body.appendChild(probe)
  const width = probe.offsetWidth
  probe.remove()
  return width
}

function DonutCenterText({
  width,
  height,
  cx,
  cy,
  size,
  centerValue,
  centerLabel,
  centerNegative,
}: {
  width: number
  height: number
  cx: number
  cy: number
  size: ChartSize
  centerValue: string
  centerLabel?: string
  centerNegative?: boolean
}) {
  const valueRef = useRef<HTMLSpanElement>(null)
  const labelRef = useRef<HTMLSpanElement>(null)
  const [scale, setScale] = useState(1)
  const base = centerTextBase(size)
  const showLabel = Boolean(centerLabel)

  useLayoutEffect(() => {
    const valueNode = valueRef.current
    const labelNode = labelRef.current
    if (!valueNode || (showLabel && !labelNode)) {
      return
    }

    let next = 1
    const apply = (value: number) => {
      valueNode.style.fontSize = `${base.value * value}px`
      if (labelNode) {
        labelNode.style.fontSize = `${base.label * value}px`
      }
    }

    const clipped = (value: number) => {
      if (width <= 0) {
        return false
      }

      const available = Math.max(width - 4, 0)
      const valueTooWide = centerValue
        .split("\n")
        .some((line) => textWidth(valueNode, line, base.value * value) > available)
      if (valueTooWide) {
        return true
      }

      return Boolean(
        showLabel &&
          labelNode &&
          centerLabel &&
          textWidth(labelNode, centerLabel, base.label * value) > available
      )
    }

    apply(next)
    while (next > CENTER_TEXT_MIN_SCALE && clipped(next)) {
      next = Math.round((next - CENTER_TEXT_STEP) * 100) / 100
      apply(next)
    }

    setScale(next)
  }, [base.label, base.value, centerLabel, centerValue, height, showLabel, width])

  return (
    <foreignObject
      x={cx - width / 2}
      y={cy - height / 2}
      width={width}
      height={height}
      pointerEvents="none"
    >
      <div className="flex size-full flex-col items-center justify-center overflow-hidden px-0.5 text-center">
        <span
          ref={valueRef}
          className={
            centerNegative
              ? "w-full shrink-0 whitespace-pre font-semibold tabular-nums text-destructive"
              : "w-full shrink-0 whitespace-pre font-semibold tabular-nums text-foreground"
          }
          style={{ fontSize: `${base.value * scale}px` }}
        >
          {centerValue}
        </span>
        {showLabel ? (
          <span
            ref={labelRef}
            className="w-full shrink-0 whitespace-nowrap text-muted-foreground"
            style={{ fontSize: `${base.label * scale}px` }}
          >
            {centerLabel}
          </span>
        ) : null}
      </div>
    </foreignObject>
  )
}

function groupSlices(slices: SliceDatum[], otherLabel: string): PreparedSlice[] {
  const ranked = slices
    .filter((slice) => slice.value !== 0)
    .map((slice) => ({ ...slice, weight: Math.abs(slice.value) }))
    .toSorted((a, b) => b.weight - a.weight)

  const head = ranked.slice(0, MAX_SEGMENTS)
  const tail = ranked.slice(MAX_SEGMENTS)
  const other: PreparedSlice[] = [false, true].flatMap((hatched) => {
    const group = tail.filter((slice) => Boolean(slice.hatched) === hatched)
    const value = group.reduce((sum, slice) => sum + slice.value, 0)
    const weight = group.reduce((sum, slice) => sum + slice.weight, 0)
    return weight > 0
      ? [
          {
            id: hatched ? "other-hatched" : "other",
            name: otherLabel,
            value,
            weight,
            color: OTHER_COLOR,
            hatched,
          },
        ]
      : []
  })

  return [...head, ...other]
}

export function DonutCard({
  slices,
  size,
  centerValue,
  centerLabel,
  centerNegative,
  formatValue,
  formatLabel,
}: DonutCardProps) {
  const { i18n, t } = useTranslation()
  const chartRef = useRef<HTMLDivElement>(null)
  const focusedIdRef = useRef<string | null>(null)
  const activeIdRef = useRef<string | null>(null)
  const preparedRef = useRef<PreparedSlice[]>([])
  const hatchPrefix = useId().replace(/:/g, "")
  const preview = size === "small"
  const radiusScale = size === "large" ? 0.884736 : 1
  const innerRadius = 66 * radiusScale
  const outerRadius = 76 * radiusScale
  const percentFormat = new Intl.NumberFormat(i18n.language, {
    style: "percent",
    maximumFractionDigits: 1,
  })

  const prepared = groupSlices(slices, t("budget.chart.other"))
  preparedRef.current = prepared
  const sliceKey = prepared.map((slice) => slice.id).join("|")
  const isEmpty = prepared.length === 0
  const sliceTotal = prepared.reduce((sum, slice) => sum + slice.weight, 0)
  const labelledIds = new Set(
    preview
      ? []
      : prepared
          .slice(0, MAX_SEGMENTS)
          .filter((slice) => slice.weight / sliceTotal >= MIN_LABEL_SHARE)
          .slice(0, MAX_LABELS)
          .map((slice) => slice.id)
  )
  const hatched = prepared.filter((slice) => slice.hatched)

  function handleLegendHover(id: string | null) {
    focusedIdRef.current = id
    if (id != null) {
      activeIdRef.current = id
    }
    const root = chartRef.current
    stampDonutSliceIds(root, prepared)
    applyDonutFocus(root, id, activeIdRef.current)
  }

  useLayoutEffect(() => {
    const root = chartRef.current
    if (!root) {
      return
    }

    const sync = () => {
      stampDonutSliceIds(root, preparedRef.current)
      applyDonutFocus(root, focusedIdRef.current, activeIdRef.current)
    }

    sync()
    const observer = new MutationObserver(sync)
    observer.observe(root, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [sliceKey])

  function hatchId(id: string) {
    return `${hatchPrefix}-${id}`
  }

  function renderLabelLine({ id, points }: LabelLineProps) {
    if (!labelledIds.has(id)) {
      return <g />
    }

    return (
      <polyline
        points={points.map((point) => `${point.x},${point.y}`).join(" ")}
        fill="none"
        stroke="var(--border)"
        pointerEvents="none"
        data-slice-id={id}
        className="chart-focus-target"
      />
    )
  }

  function renderLabel({ id, x, y, textAnchor, percent }: LabelProps) {
    if (!labelledIds.has(id)) {
      return <g />
    }

    const slice = prepared.find((item) => item.id === id)
    if (!slice) {
      return <g />
    }

    const valueText = formatLabel
      ? formatLabel(slice, percent)
      : `${formatValue(slice.value)} (${percentFormat.format(percent)})`
    const [firstLine, secondLine] = valueText.split("\n")

    return (
      <text
        x={x}
        y={y}
        textAnchor={textAnchor}
        dominantBaseline="central"
        pointerEvents="none"
        data-slice-id={id}
        className="fill-muted-foreground text-[10px] tabular-nums chart-focus-target"
      >
        {secondLine ? (
          <>
            <tspan x={x} dy="-0.45em">
              {firstLine}
            </tspan>
            <tspan x={x} dy="1.1em">
              {secondLine}
            </tspan>
          </>
        ) : (
          firstLine
        )}
      </text>
    )
  }

  return (
    <div className="flex size-full min-h-0 min-w-0">
      <div ref={chartRef} className="chart-focus-root min-h-0 min-w-0 flex-1">
        <ChartContainer config={CHART_CONFIG} className="aspect-auto size-full">
          <PieChart>
            <defs>
              {hatched.map((slice) => (
                <pattern
                  key={slice.id}
                  id={hatchId(slice.id)}
                  patternUnits="userSpaceOnUse"
                  width="6"
                  height="6"
                  patternTransform="rotate(45)"
                >
                  <rect width="6" height="6" fill={slice.color} />
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="6"
                    stroke="var(--card)"
                    strokeWidth="2.5"
                    strokeOpacity="0.55"
                  />
                </pattern>
              ))}
            </defs>
            {isEmpty ? null : (
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    hideLabel
                    formatter={(_value, _name, item) => {
                      const slice = item.payload as PreparedSlice
                      return (
                        <div className="flex w-full justify-between gap-4">
                          <span>{slice.name}</span>
                          <span className="whitespace-pre font-mono tabular-nums">
                            {formatValue(slice.value)}
                          </span>
                        </div>
                      )
                    }}
                  />
                }
              />
            )}
            <Pie
              data={isEmpty ? EMPTY_SLICES : prepared}
              dataKey="weight"
              nameKey="name"
              startAngle={90}
              endAngle={-270}
              innerRadius={`${innerRadius}%`}
              outerRadius={`${outerRadius}%`}
              strokeWidth={2}
              stroke="var(--card)"
              isAnimationActive={false}
              shape={DonutSectorShape}
              label={preview || isEmpty ? false : (props) => renderLabel(props as unknown as LabelProps)}
              labelLine={
                preview || isEmpty
                  ? false
                  : (props) => renderLabelLine(props as unknown as LabelLineProps)
              }
            >
              {isEmpty ? (
                <Cell fill="var(--muted)" />
              ) : (
                prepared.map((slice) => (
                  <Cell
                    key={slice.id}
                    fill={slice.hatched ? `url(#${hatchId(slice.id)})` : slice.color}
                  />
                ))
              )}
              <Label
                content={({ viewBox }) => {
                  if (!viewBox || !("cx" in viewBox) || !("cy" in viewBox)) {
                    return null
                  }

                  const cx = viewBox.cx ?? 0
                  const cy = viewBox.cy ?? 0
                  const chartOuterRadius =
                    "outerRadius" in viewBox && typeof viewBox.outerRadius === "number"
                      ? viewBox.outerRadius
                      : 0
                  const chartInnerRadius =
                    "innerRadius" in viewBox &&
                    typeof viewBox.innerRadius === "number" &&
                    viewBox.innerRadius > 0
                      ? viewBox.innerRadius
                      : chartOuterRadius * (innerRadius / outerRadius)
                  const width = chartInnerRadius * 2 * 0.9
                  const height = chartInnerRadius * Math.SQRT2 * 0.92

                  return (
                    <DonutCenterText
                      width={width}
                      height={height}
                      cx={cx}
                      cy={cy}
                      size={size}
                      centerValue={centerValue}
                      centerLabel={preview ? undefined : centerLabel}
                      centerNegative={centerNegative}
                    />
                  )
                }}
              />
            </Pie>
          </PieChart>
        </ChartContainer>
      </div>
      {preview ? null : <ChartLegendList items={prepared} onHoverChange={handleLegendHover} />}
    </div>
  )
}
