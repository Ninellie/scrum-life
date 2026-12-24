import { useMemo } from "react"
import { useTranslation } from "react-i18next"

import { formatDuration, formatDurationLines } from "@/stats/stat-time"

export function useStatFormat() {
  const { i18n, t } = useTranslation()

  return useMemo(() => {
    const pointsFormat = new Intl.NumberFormat(i18n.language, {
      maximumFractionDigits: 2,
    })
    const compactFormat = new Intl.NumberFormat(i18n.language, {
      notation: "compact",
      maximumFractionDigits: 1,
    })

    return {
      duration: (minutes: number) =>
        formatDuration(minutes, {
          hours: (count) => t("stats.duration.hours", { count }),
          minutes: (count) => t("stats.duration.minutes", { count }),
        }),
      durationLines: (minutes: number) =>
        formatDurationLines(minutes, {
          hours: (count) => t("stats.duration.hours", { count }),
          minutes: (count) => t("stats.duration.minutes", { count }),
        }),
      points: (value: number) => pointsFormat.format(value),
      compact: (value: number) => compactFormat.format(value),
    }
  }, [i18n.language, t])
}

export function eventLabel(
  stat: { name?: string | null },
  categoryName: string | undefined,
  fallback: string
) {
  return stat.name?.trim() || categoryName || fallback
}
