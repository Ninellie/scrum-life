import { useTranslation } from "react-i18next"

import { StatsMode } from "@/stats/stats-mode"

export function StatsPage() {
  const { t } = useTranslation()

  return (
    <div className="flex min-h-full flex-col gap-4">
      <h1 className="sr-only">{t("nav.stats")}</h1>
      <StatsMode />
    </div>
  )
}
