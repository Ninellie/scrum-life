import * as React from "react"
import { cn } from "cn"
import * as RechartsPrimitive from "recharts"
import type { TooltipValueType } from "recharts"

// Format: { THEME_NAME: CSS_SELECTOR }
const THEMES = { light: "", dark: ".dark" } as const

const INITIAL_DIMENSION = { width: 320, height: 200 } as const
type TooltipNameType = number | string

export type ChartConfig = Record<
  string,
  {
    label?: React.ReactNode
    icon?: React.ComponentType
  } & (
    | { color?: string; theme?: never }
    | { color?: never; theme: Record<keyof typeof THEMES, string> }
  )
>

type ChartContextProps = {
  config: ChartConfig
}

type ChartPointer = {
  x: number
  y: number
}

type PointerStore = {
  point: ChartPointer | null
  listeners: Set<() => void>
}

type ChartSurface = {
  rootRef: React.RefObject<HTMLDivElement | null>
  pointerStore: PointerStore
}

const TOOLTIP_GAP = 12
const TOOLTIP_CARD_PAD = 6

const ChartContext = React.createContext<ChartContextProps | null>(null)
const ChartSurfaceContext = React.createContext<ChartSurface | null>(null)

function subscribePointer(store: PointerStore, onStoreChange: () => void) {
  store.listeners.add(onStoreChange)
  return () => {
    store.listeners.delete(onStoreChange)
  }
}

function emitPointer(store: PointerStore) {
  for (const listener of store.listeners) {
    listener()
  }
}

function clientToWrapper(wrapper: HTMLElement, clientX: number, clientY: number): ChartPointer {
  const rect = wrapper.getBoundingClientRect()
  const scaleX = wrapper.offsetWidth ? rect.width / wrapper.offsetWidth : 1
  const scaleY = wrapper.offsetHeight ? rect.height / wrapper.offsetHeight : 1
  return {
    x: (clientX - rect.left) / scaleX,
    y: (clientY - rect.top) / scaleY,
  }
}

function boxInWrapper(element: Element, wrapper: HTMLElement) {
  const rect = element.getBoundingClientRect()
  const topLeft = clientToWrapper(wrapper, rect.left, rect.top)
  const bottomRight = clientToWrapper(wrapper, rect.right, rect.bottom)
  return {
    top: topLeft.y,
    right: bottomRight.x,
    bottom: bottomRight.y,
    left: topLeft.x,
    width: bottomRight.x - topLeft.x,
    height: bottomRight.y - topLeft.y,
  }
}

function clamp(value: number, min: number, max: number) {
  if (min > max) {
    return min
  }
  return Math.min(Math.max(value, min), max)
}

function tooltipCoversPointer(
  x: number,
  pointerX: number,
  width: number
) {
  return pointerX >= x && pointerX <= x + width
}

function placeTooltip(
  pointer: ChartPointer,
  size: { width: number; height: number },
  card: ReturnType<typeof boxInWrapper> | null
) {
  const leftX = pointer.x - TOOLTIP_GAP - size.width
  const rightX = pointer.x + TOOLTIP_GAP
  let y = pointer.y - size.height / 2

  if (!card) {
    return { x: leftX, y }
  }

  const minX = card.left + TOOLTIP_CARD_PAD
  const maxX = card.right - TOOLTIP_CARD_PAD - size.width
  const minY = card.top + TOOLTIP_CARD_PAD
  const maxY = card.bottom - TOOLTIP_CARD_PAD - size.height
  const leftFits = leftX >= minX
  let x = clamp(leftFits ? leftX : rightX, minX, maxX)

  if (tooltipCoversPointer(x, pointer.x, size.width)) {
    const alt = clamp(leftFits ? rightX : leftX, minX, maxX)
    if (!tooltipCoversPointer(alt, pointer.x, size.width)) {
      x = alt
    }
  }

  y = clamp(y, minY, maxY)
  return { x, y }
}

function useChart() {
  const context = React.useContext(ChartContext)

  if (!context) {
    throw new Error("useChart must be used within a <ChartContainer />")
  }

  return context
}

function ChartContainer({
  id,
  className,
  children,
  config,
  initialDimension = INITIAL_DIMENSION,
  onPointerMove,
  onPointerLeave,
  ...props
}: React.ComponentProps<"div"> & {
  config: ChartConfig
  children: React.ComponentProps<
    typeof RechartsPrimitive.ResponsiveContainer
  >["children"]
  initialDimension?: {
    width: number
    height: number
  }
}) {
  const uniqueId = React.useId()
  const chartId = `chart-${id ?? uniqueId.replace(/:/g, "")}`
  const rootRef = React.useRef<HTMLDivElement>(null)
  const pointerStoreRef = React.useRef<PointerStore>({
    point: null,
    listeners: new Set(),
  })
  const surface = React.useMemo(
    () => ({ rootRef, pointerStore: pointerStoreRef.current }),
    []
  )

  return (
    <ChartContext.Provider value={{ config }}>
      <ChartSurfaceContext.Provider value={surface}>
        <div
          ref={rootRef}
          data-slot="chart"
          data-chart={chartId}
          className={cn(
            "flex aspect-video justify-center overflow-visible text-xs [&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground [&_.recharts-cartesian-grid_line[stroke='#ccc']]:stroke-border/50 [&_.recharts-curve.recharts-tooltip-cursor]:stroke-border [&_.recharts-dot[stroke='#fff']]:stroke-transparent [&_.recharts-layer]:outline-hidden [&_.recharts-polar-grid_[stroke='#ccc']]:stroke-border [&_.recharts-radial-bar-background-sector]:fill-muted [&_.recharts-rectangle.recharts-tooltip-cursor]:fill-muted [&_.recharts-reference-line_[stroke='#ccc']]:stroke-border [&_.recharts-sector]:outline-hidden [&_.recharts-sector[stroke='#fff']]:stroke-transparent [&_.recharts-surface]:outline-hidden [&_.recharts-wrapper]:overflow-visible",
            className
          )}
          {...props}
          onPointerMove={(event) => {
            const wrapper = rootRef.current?.querySelector(".recharts-wrapper")
            if (wrapper instanceof HTMLElement) {
              pointerStoreRef.current.point = clientToWrapper(
                wrapper,
                event.clientX,
                event.clientY
              )
              emitPointer(pointerStoreRef.current)
            }
            onPointerMove?.(event)
          }}
          onPointerLeave={(event) => {
            pointerStoreRef.current.point = null
            emitPointer(pointerStoreRef.current)
            onPointerLeave?.(event)
          }}
        >
          <ChartStyle id={chartId} config={config} />
          <RechartsPrimitive.ResponsiveContainer
            initialDimension={initialDimension}
          >
            {children}
          </RechartsPrimitive.ResponsiveContainer>
        </div>
      </ChartSurfaceContext.Provider>
    </ChartContext.Provider>
  )
}

const ChartStyle = ({ id, config }: { id: string; config: ChartConfig }) => {
  const colorConfig = Object.entries(config).filter(
    ([, config]) => config.theme ?? config.color
  )

  if (!colorConfig.length) {
    return null
  }

  return (
    <style
      dangerouslySetInnerHTML={{
        __html: Object.entries(THEMES)
          .map(
            ([theme, prefix]) => `
${prefix} [data-chart=${id}] {
${colorConfig
  .map(([key, itemConfig]) => {
    const color =
      itemConfig.theme?.[theme as keyof typeof itemConfig.theme] ??
      itemConfig.color
    return color ? `  --color-${key}: ${color};` : null
  })
  .join("\n")}
}
`
          )
          .join("\n"),
      }}
    />
  )
}

function useChartPointer() {
  const surface = React.useContext(ChartSurfaceContext)
  const subscribe = React.useCallback(
    (onStoreChange: () => void) =>
      surface ? subscribePointer(surface.pointerStore, onStoreChange) : () => {},
    [surface]
  )
  return React.useSyncExternalStore(
    subscribe,
    () => surface?.pointerStore.point ?? null,
    () => null
  )
}

// The default Tooltip glides between positions, which makes it fly in from the corner of the
// chart. Without that transition it stays next to the cursor; the content fades in on its own.
function ChartTooltip({
  wrapperStyle,
  position,
  ...props
}: React.ComponentProps<typeof RechartsPrimitive.Tooltip>) {
  const surface = React.useContext(ChartSurfaceContext)
  const pointer = useChartPointer()
  const active = RechartsPrimitive.useIsTooltipActive()
  const coordinate = RechartsPrimitive.useActiveTooltipCoordinate()
  const sizeRef = React.useRef({ width: 0, height: 0 })
  const [, setMeasureTick] = React.useState(0)

  React.useLayoutEffect(() => {
    if (!active) {
      return
    }

    const tooltip = surface?.rootRef.current?.querySelector(".recharts-tooltip-wrapper")
    if (!(tooltip instanceof HTMLElement)) {
      return
    }

    const width = tooltip.offsetWidth
    const height = tooltip.offsetHeight
    if (width === 0 || height === 0) {
      return
    }

    if (sizeRef.current.width !== width || sizeRef.current.height !== height) {
      sizeRef.current = { width, height }
      setMeasureTick((tick) => tick + 1)
    }
  })

  let nextPosition = position
  if (position == null && active) {
    const root = surface?.rootRef.current
    const wrapper = root?.querySelector(".recharts-wrapper")
    const cursor =
      pointer ??
      (coordinate?.x != null && coordinate.y != null
        ? { x: coordinate.x, y: coordinate.y }
        : null)
    const size = sizeRef.current

    if (cursor && size.width > 0 && size.height > 0 && wrapper instanceof HTMLElement) {
      const card = root?.closest("[data-slot=card]")
      nextPosition = placeTooltip(
        cursor,
        size,
        card instanceof HTMLElement ? boxInWrapper(card, wrapper) : null
      )
    }
  }

  return (
    <RechartsPrimitive.Tooltip
      isAnimationActive={false}
      allowEscapeViewBox={{ x: true, y: true }}
      wrapperStyle={{
        zIndex: 50,
        ...(nextPosition ? null : { visibility: "hidden" }),
        ...wrapperStyle,
      }}
      {...props}
      position={nextPosition}
    />
  )
}

function ChartTooltipContent({
  active,
  payload,
  className,
  indicator = "dot",
  hideLabel = false,
  hideIndicator = false,
  label,
  labelFormatter,
  labelClassName,
  formatter,
  color,
  nameKey,
  labelKey,
}: React.ComponentProps<typeof RechartsPrimitive.Tooltip> &
  React.ComponentProps<"div"> & {
    hideLabel?: boolean
    hideIndicator?: boolean
    indicator?: "line" | "dot" | "dashed"
    nameKey?: string
    labelKey?: string
  } & Omit<
    RechartsPrimitive.DefaultTooltipContentProps<
      TooltipValueType,
      TooltipNameType
    >,
    "accessibilityLayer"
  >) {
  const { config } = useChart()

  const tooltipLabel = React.useMemo(() => {
    if (hideLabel || !payload?.length) {
      return null
    }

    const [item] = payload
    const key = `${labelKey ?? item?.dataKey ?? item?.name ?? "value"}`
    const itemConfig = getPayloadConfigFromPayload(config, item, key)
    const value =
      !labelKey && typeof label === "string"
        ? (config[label]?.label ?? label)
        : itemConfig?.label

    if (labelFormatter) {
      return (
        <div className={cn("font-medium", labelClassName)}>
          {labelFormatter(value, payload)}
        </div>
      )
    }

    if (!value) {
      return null
    }

    return <div className={cn("font-medium", labelClassName)}>{value}</div>
  }, [
    label,
    labelFormatter,
    payload,
    hideLabel,
    labelClassName,
    config,
    labelKey,
  ])

  if (!active || !payload?.length) {
    return null
  }

  const nestLabel = payload.length === 1 && indicator !== "dot"

  return (
    <div
      className={cn(
        "grid min-w-32 animate-in items-start gap-1.5 rounded-xl bg-popover fade-in-0 slide-in-from-bottom-1 duration-150 px-2.5 py-1.5 text-xs text-popover-foreground shadow-lg ring-1 ring-foreground/10",
        className
      )}
    >
      {!nestLabel ? tooltipLabel : null}
      <div className="grid gap-1.5">
        {payload
          .filter((item) => item.type !== "none")
          .map((item, index) => {
            const key = `${nameKey ?? item.name ?? item.dataKey ?? "value"}`
            const itemConfig = getPayloadConfigFromPayload(config, item, key)
            const indicatorColor = color ?? item.payload?.fill ?? item.color

            return (
              <div
                key={index}
                className={cn(
                  "flex w-full flex-wrap items-stretch gap-2 [&>svg]:h-2.5 [&>svg]:w-2.5 [&>svg]:text-muted-foreground",
                  indicator === "dot" && "items-center"
                )}
              >
                {formatter && item?.value !== undefined && item.name ? (
                  formatter(item.value, item.name, item, index, item.payload)
                ) : (
                  <>
                    {itemConfig?.icon ? (
                      <itemConfig.icon />
                    ) : (
                      !hideIndicator && (
                        <div
                          className={cn(
                            "shrink-0 rounded-[2px] border-(--color-border) bg-(--color-bg)",
                            {
                              "h-2.5 w-2.5": indicator === "dot",
                              "w-1": indicator === "line",
                              "w-0 border-[1.5px] border-dashed bg-transparent":
                                indicator === "dashed",
                              "my-0.5": nestLabel && indicator === "dashed",
                            }
                          )}
                          style={
                            {
                              "--color-bg": indicatorColor,
                              "--color-border": indicatorColor,
                            } as React.CSSProperties
                          }
                        />
                      )
                    )}
                    <div
                      className={cn(
                        "flex flex-1 justify-between leading-none",
                        nestLabel ? "items-end" : "items-center"
                      )}
                    >
                      <div className="grid gap-1.5">
                        {nestLabel ? tooltipLabel : null}
                        <span className="text-muted-foreground">
                          {itemConfig?.label ?? item.name}
                        </span>
                      </div>
                      {item.value != null && (
                        <span className="font-mono font-medium text-foreground tabular-nums">
                          {typeof item.value === "number"
                            ? item.value.toLocaleString()
                            : String(item.value)}
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>
            )
          })}
      </div>
    </div>
  )
}

const ChartLegend = RechartsPrimitive.Legend

function ChartLegendContent({
  className,
  hideIcon = false,
  payload,
  verticalAlign = "bottom",
  nameKey,
}: React.ComponentProps<"div"> & {
  hideIcon?: boolean
  nameKey?: string
} & RechartsPrimitive.DefaultLegendContentProps) {
  const { config } = useChart()

  if (!payload?.length) {
    return null
  }

  return (
    <div
      className={cn(
        "flex items-center justify-center gap-4",
        verticalAlign === "top" ? "pb-3" : "pt-3",
        className
      )}
    >
      {payload
        .filter((item) => item.type !== "none")
        .map((item, index) => {
          const key = `${nameKey ?? item.dataKey ?? "value"}`
          const itemConfig = getPayloadConfigFromPayload(config, item, key)

          return (
            <div
              key={index}
              className={cn(
                "flex items-center gap-1.5 [&>svg]:h-3 [&>svg]:w-3 [&>svg]:text-muted-foreground"
              )}
            >
              {itemConfig?.icon && !hideIcon ? (
                <itemConfig.icon />
              ) : (
                <div
                  className="h-2 w-2 shrink-0 rounded-[2px]"
                  style={{
                    backgroundColor: item.color,
                  }}
                />
              )}
              {itemConfig?.label}
            </div>
          )
        })}
    </div>
  )
}

function getPayloadConfigFromPayload(
  config: ChartConfig,
  payload: unknown,
  key: string
) {
  if (typeof payload !== "object" || payload === null) {
    return undefined
  }

  const payloadPayload =
    "payload" in payload &&
    typeof payload.payload === "object" &&
    payload.payload !== null
      ? payload.payload
      : undefined

  let configLabelKey: string = key

  if (
    key in payload &&
    typeof payload[key as keyof typeof payload] === "string"
  ) {
    configLabelKey = payload[key as keyof typeof payload] as string
  } else if (
    payloadPayload &&
    key in payloadPayload &&
    typeof payloadPayload[key as keyof typeof payloadPayload] === "string"
  ) {
    configLabelKey = payloadPayload[
      key as keyof typeof payloadPayload
    ] as string
  }

  return configLabelKey in config ? config[configLabelKey] : config[key]
}

export {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  ChartStyle,
}
