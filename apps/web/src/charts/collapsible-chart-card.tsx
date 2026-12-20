import type { KeyboardEvent, PointerEvent, ReactNode } from "react"
import { EllipsisVerticalIcon, GripVerticalIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import type { ChartPresetItem, XScale } from "@/charts/types"
import { Card } from "@/components/ui/card"
import {
  DropdownMenu,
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

type CollapsibleChartCardProps = {
  chart: ChartPresetItem
  title: string
  canReorder: boolean
  dragging: boolean
  onToggleExpanded: () => void
  onRemove: () => void
  onChangeScale: (scale: XScale) => void
  onGripPointerDown: (event: PointerEvent<HTMLButtonElement>) => void
  onGripKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void
  children: ReactNode
}

function cardSizeClass(chart: ChartPresetItem) {
  if (chart.expanded) {
    return chart.type === "donut" ? "h-[30rem] w-full md:h-88" : "h-44 w-full"
  }

  return chart.type === "donut"
    ? "h-28 min-w-56 basis-[calc((100%-2rem)/3)]"
    : "h-22 min-w-56 basis-[calc((100%-2rem)/3)]"
}

export function CollapsibleChartCard({
  chart,
  title,
  canReorder,
  dragging,
  onToggleExpanded,
  onRemove,
  onChangeScale,
  onGripPointerDown,
  onGripKeyDown,
  children,
}: CollapsibleChartCardProps) {
  const { t } = useTranslation()
  const series = chart.type !== "donut"

  return (
    <Card
      data-chart-id={chart.id}
      className={cn(
        "relative shrink-0 gap-0 py-0",
        cardSizeClass(chart),
        dragging && "opacity-40"
      )}
    >
      <div className="size-full min-h-0 min-w-0">{children}</div>
      <div className="absolute top-1 right-1 z-10 flex items-center">
        {canReorder ? (
          <button
            type="button"
            className="flex size-7 touch-none items-center justify-center text-muted-foreground outline-none hover:text-foreground focus-visible:text-foreground"
            aria-label={t("charts.move", { title })}
            onPointerDown={onGripPointerDown}
            onKeyDown={onGripKeyDown}
          >
            <GripVerticalIcon className="size-4" />
          </button>
        ) : null}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex size-7 items-center justify-center text-muted-foreground outline-none hover:text-foreground focus-visible:text-foreground data-[state=open]:text-foreground"
              aria-label={t("charts.actions", { title })}
            >
              <EllipsisVerticalIcon className="size-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuLabel>{title}</DropdownMenuLabel>
            <DropdownMenuItem onSelect={onToggleExpanded}>
              {chart.expanded ? t("charts.collapse") : t("charts.expand")}
            </DropdownMenuItem>
            {series ? (
              <>
                <DropdownMenuSeparator />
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
              </>
            ) : null}
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={onRemove}>
              {t("charts.remove")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </Card>
  )
}
