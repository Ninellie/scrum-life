import { useState } from "react"
import { Trash2Icon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"

type InlineDeleteProps = {
  onConfirm: () => void
  isPending: boolean
}

export function InlineDelete({ onConfirm, isPending }: InlineDeleteProps) {
  const { t } = useTranslation()
  const [isConfirming, setIsConfirming] = useState(false)

  if (!isConfirming) {
    return (
      <Button
        variant="ghost"
        size="icon"
        aria-label={t("common.delete")}
        onClick={() => setIsConfirming(true)}
      >
        <Trash2Icon />
      </Button>
    )
  }

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-muted-foreground">{t("common.deleteQuestion")}</span>
      <Button variant="destructive" size="sm" disabled={isPending} onClick={onConfirm}>
        {isPending ? <Spinner data-icon="inline-start" /> : null}
        {t("common.delete")}
      </Button>
      <Button variant="ghost" size="sm" disabled={isPending} onClick={() => setIsConfirming(false)}>
        {t("common.cancel")}
      </Button>
    </div>
  )
}
