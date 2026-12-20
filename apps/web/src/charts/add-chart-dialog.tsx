import { useState } from "react"
import { BarChart3Icon, LineChartIcon, PieChartIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import {
  catalogPairs,
  createChart,
  metricsForType,
  pairKey,
  usedPairs,
} from "@/charts/catalog"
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
import { cn } from "cn"

const TYPES: { type: ChartType; icon: typeof LineChartIcon }[] = [
  { type: "line", icon: LineChartIcon },
  { type: "donut", icon: PieChartIcon },
  { type: "bar", icon: BarChart3Icon },
]

type AddChartDialogProps = {
  page: PresetPage
  charts: ChartPresetItem[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onAdd: (charts: ChartPresetItem[]) => void
}

export function AddChartDialog({ page, charts, open, onOpenChange, onAdd }: AddChartDialogProps) {
  const { t } = useTranslation()
  const [type, setType] = useState<ChartType | null>(null)
  const used = usedPairs(charts)
  const missing = catalogPairs(page).filter((pair) => !used.has(pairKey(pair.type, pair.metric)))

  function close() {
    setType(null)
    onOpenChange(false)
  }

  function addOne(metric: string) {
    if (!type || used.has(pairKey(type, metric))) {
      return
    }

    onAdd([...charts, createChart(type, metric)])
    close()
  }

  function addAll() {
    if (missing.length === 0) {
      return
    }

    onAdd([...charts, ...missing.map((pair) => createChart(pair.type, pair.metric))])
    close()
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setType(null)
        }
        onOpenChange(next)
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("charts.addChart")}</DialogTitle>
          <DialogDescription>
            {type ? t("charts.pickMetric") : t("charts.pickType")}
          </DialogDescription>
        </DialogHeader>
        {type ? (
          <div className="grid gap-2">
            {metricsForType(page, type).map((metric) => {
              const added = used.has(pairKey(type, metric.id))
              return (
                <button
                  key={metric.id}
                  type="button"
                  disabled={added}
                  onClick={() => addOne(metric.id)}
                  className={cn(
                    "flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm ring-1 ring-foreground/10",
                    added
                      ? "cursor-not-allowed opacity-60"
                      : "hover:bg-muted"
                  )}
                >
                  <span>{t(metric.titleKey)}</span>
                  {added ? (
                    <span className="text-xs text-muted-foreground">{t("charts.added")}</span>
                  ) : null}
                </button>
              )
            })}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {TYPES.map(({ type: chartType, icon: Icon }) => (
              <button
                key={chartType}
                type="button"
                onClick={() => setType(chartType)}
                className="flex flex-col items-center gap-2 rounded-xl px-3 py-4 text-sm ring-1 ring-foreground/10 hover:bg-muted"
              >
                <Icon className="size-6" />
                {t(`charts.type.${chartType}`)}
              </button>
            ))}
          </div>
        )}
        <DialogFooter>
          {type ? (
            <Button variant="outline" onClick={() => setType(null)}>
              {t("charts.back")}
            </Button>
          ) : null}
          <Button variant="outline" disabled={missing.length === 0} onClick={addAll}>
            {t("charts.addAll")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
