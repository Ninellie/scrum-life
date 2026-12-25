import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"

type SaveViewButtonProps = {
  dirty: boolean
  pending: boolean
  onSave: () => void
}

export function SaveViewButton({ dirty, pending, onSave }: SaveViewButtonProps) {
  const { t } = useTranslation()

  if (!dirty) {
    return null
  }

  return (
    <Button type="button" size="sm" disabled={pending} onClick={onSave}>
      {pending ? <Spinner data-icon="inline-start" /> : null}
      {t("charts.views.saveChanges")}
    </Button>
  )
}
