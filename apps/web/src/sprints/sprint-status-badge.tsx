import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import type { SprintStatus } from "@/sprints/sprint-utils"

const STATUS_VARIANT = {
  current: "default",
  upcoming: "secondary",
  past: "outline",
} as const

export function SprintStatusBadge({ status }: { status: SprintStatus }) {
  const { t } = useTranslation()

  return <Badge variant={STATUS_VARIANT[status]}>{t(`sprints.status.${status}`)}</Badge>
}
