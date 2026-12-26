import { useState } from "react"
import { BarChart3Icon, LineChartIcon, PieChartIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { createChart, metricsForType, pairKey, usedPairs } from "@/charts/catalog"
import type { ChartPresetItem, ChartType } from "@/charts/types"
import type { PresetPage } from "@/charts/use-page-preset"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

const TYPES: { type: ChartType; icon: typeof LineChartIcon }[] = [
  { type: "line", icon: LineChartIcon },
  { type: "donut", icon: PieChartIcon },
  { type: "bar", icon: BarChart3Icon },
]

type AddChartButtonsProps = {
  page: PresetPage
  charts: ChartPresetItem[]
  onAdd: (charts: ChartPresetItem[]) => void
}

export function AddChartButtons({ page, charts, onAdd }: AddChartButtonsProps) {
  const { t } = useTranslation()
  const [type, setType] = useState<ChartType | null>(null)
  const used = usedPairs(charts)
  const missing = type
    ? metricsForType(page, type).filter((metric) => !used.has(pairKey(type, metric.id)))
    : []

  function close() {
    setType(null)
  }

  function addOne(metric: string) {
    if (!type) {
      return
    }

    onAdd([...charts, createChart(type, metric)])
    close()
  }

  function addAll() {
    if (!type || missing.length === 0) {
      return
    }

    onAdd([...charts, ...missing.map((metric) => createChart(type, metric.id))])
    close()
  }

  return (
    <>
      {TYPES.map(({ type: chartType, icon: Icon }) => (
        <Button
          key={chartType}
          type="button"
          variant="toolbar"
          size="icon"
          className="size-[30px]"
          aria-label={t(`charts.type.${chartType}`)}
          title={t(`charts.type.${chartType}`)}
          onClick={() => setType(chartType)}
        >
          <Icon />
        </Button>
      ))}
      <Dialog
        open={type !== null}
        onOpenChange={(next) => {
          if (!next) {
            close()
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{type ? t(`charts.type.${type}`) : t("charts.addChart")}</DialogTitle>
            <DialogDescription>{t("charts.pickMetric")}</DialogDescription>
          </DialogHeader>
          {type ? (
            <div className="grid gap-2">
              {metricsForType(page, type).map((metric) => (
                <button
                  key={metric.id}
                  type="button"
                  onClick={() => addOne(metric.id)}
                  className="flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm ring-1 ring-foreground/10 hover:bg-muted"
                >
                  <span>{t(metric.titleKey)}</span>
                </button>
              ))}
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" disabled={missing.length === 0} onClick={addAll}>
              {t("charts.addAll")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
