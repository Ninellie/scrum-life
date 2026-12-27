import type { KeyboardEvent, PointerEvent, ReactNode } from "react"
import {
  EllipsisVerticalIcon,
  GripVerticalIcon,
  Maximize2Icon,
  Minimize2Icon,
  SquareIcon,
} from "lucide-react"
import { useTranslation } from "react-i18next"

import type { ChartCurve, ChartPresetItem, ChartSize, ChartSplit, XScale } from "@/charts/types"
import { Card } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "cn"

const SCALES: XScale[] = ["day", "week", "month"]
const SPLITS: ChartSplit[] = ["none", "category"]
const CURVES: ChartCurve[] = ["monotone", "linear", "natural", "step"]
const SIZES: { size: ChartSize; icon: typeof Minimize2Icon }[] = [
  { size: "small", icon: Minimize2Icon },
  { size: "medium", icon: SquareIcon },
  { size: "large", icon: Maximize2Icon },
]
const ICON_BUTTON_CLASS =
  "flex size-5 items-center justify-center text-muted-foreground outline-none hover:text-foreground focus-visible:text-foreground"

type CollapsibleChartCardProps = {
  chart: ChartPresetItem
  title: string
  canReorder: boolean
  dragging: boolean
  canSplit: boolean
  onChangeSize: (size: ChartSize) => void
  onRemove: () => void
  onChangeScale: (scale: XScale) => void
  onChangeCurve: (curve: ChartCurve) => void
  onChangeShowValues: (showValues: boolean) => void
  onChangeSplit: (split: ChartSplit) => void
  onGripPointerDown: (event: PointerEvent<HTMLButtonElement>) => void
  onGripKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void
  children: ReactNode
}

function cardSizeClass(size: ChartSize, donut: boolean) {
  if (donut) {
    if (size === "small") {
      return "h-33 min-w-16 basis-[calc((100%-8rem)/9)]"
    }

    return size === "large"
      ? "h-96 w-full min-w-0 md:min-w-56 md:basis-[calc((100%-2rem)/3)]"
      : "h-52 w-full min-w-0 md:min-w-56 md:basis-[calc((100%-2rem)/3)]"
  }

  if (size === "small") {
    return "h-33 w-full min-w-0 sm:w-auto sm:min-w-56 sm:basis-[calc((100%-2rem)/3)]"
  }

  return size === "large" ? "h-96 w-full" : "h-52 w-full"
}

export function CollapsibleChartCard({
  chart,
  title,
  canReorder,
  dragging,
  canSplit,
  onChangeSize,
  onRemove,
  onChangeScale,
  onChangeCurve,
  onChangeShowValues,
  onChangeSplit,
  onGripPointerDown,
  onGripKeyDown,
  children,
}: CollapsibleChartCardProps) {
  const { t } = useTranslation()
  const series = chart.type !== "donut"
  const line = chart.type === "line"

  return (
    <Card
      data-chart-id={chart.id}
      className={cn(
        "relative shrink-0 gap-0 overflow-visible py-0",
        cardSizeClass(chart.size, chart.type === "donut"),
        dragging && "opacity-40"
      )}
    >
      <div className="flex h-8 shrink-0 items-center gap-1 pr-1 pl-2">
        <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{title}</p>
        <div className="flex items-center gap-1">
          <div
            role="radiogroup"
            aria-label={t("charts.size", { title })}
            className="flex items-center gap-1"
          >
            {SIZES.map(({ size, icon: Icon }) => (
              <button
                key={size}
                type="button"
                role="radio"
                aria-checked={chart.size === size}
                aria-label={t(`charts.sizes.${size}`)}
                className={cn(ICON_BUTTON_CLASS, chart.size === size && "text-foreground")}
                onClick={() => onChangeSize(size)}
              >
                <Icon className="size-3" />
              </button>
            ))}
          </div>
          {canReorder ? (
            <button
              type="button"
              className={cn(ICON_BUTTON_CLASS, "touch-none")}
              aria-label={t("charts.move", { title })}
              onPointerDown={onGripPointerDown}
              onKeyDown={onGripKeyDown}
            >
              <GripVerticalIcon className="size-3" />
            </button>
          ) : null}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className={cn(ICON_BUTTON_CLASS, "data-[state=open]:text-foreground")}
                aria-label={t("charts.actions", { title })}
              >
                <EllipsisVerticalIcon className="size-3" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              {series ? (
                <DropdownMenuRadioGroup
                  value={chart.xScale ?? "day"}
                  onValueChange={(value) => onChangeScale(value as XScale)}
                >
                  {SCALES.map((scale) => (
                    <DropdownMenuRadioItem key={scale} value={scale}>
                      {t(`charts.scale.${scale}`)}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              ) : null}
              {line ? (
                <>
                  {series ? <DropdownMenuSeparator /> : null}
                  <DropdownMenuLabel>{t("charts.curve.label")}</DropdownMenuLabel>
                  <DropdownMenuRadioGroup
                    value={chart.curve ?? "monotone"}
                    onValueChange={(value) => onChangeCurve(value as ChartCurve)}
                  >
                    {CURVES.map((curve) => (
                      <DropdownMenuRadioItem key={curve} value={curve}>
                        {t(`charts.curve.${curve}`)}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </>
              ) : null}
              {series ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuCheckboxItem
                    checked={chart.showValues === true}
                    onCheckedChange={(checked) => onChangeShowValues(checked === true)}
                  >
                    {t("charts.showValues")}
                  </DropdownMenuCheckboxItem>
                </>
              ) : null}
              {canSplit ? (
                <>
                  {series || line ? <DropdownMenuSeparator /> : null}
                  <DropdownMenuLabel>{t("charts.split.label")}</DropdownMenuLabel>
                  <DropdownMenuRadioGroup
                    value={chart.split ?? "none"}
                    onValueChange={(value) => onChangeSplit(value as ChartSplit)}
                  >
                    {SPLITS.map((split) => (
                      <DropdownMenuRadioItem key={split} value={split}>
                        {t(`charts.split.${split}`)}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </>
              ) : null}
              {series || line || canSplit ? <DropdownMenuSeparator /> : null}
              <DropdownMenuItem variant="destructive" onSelect={onRemove}>
                {t("charts.remove")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <div className="min-h-0 min-w-0 flex-1 overflow-visible">{children}</div>
    </Card>
  )
}
