import { CircleAlertIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

export function RowError({ messages }: { messages: string[] }) {
  const { t } = useTranslation()

  if (messages.length === 0) {
    return null
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          tooltip={false}
          className="text-destructive"
          aria-label={t("budget.transactionError")}
        >
          <CircleAlertIcon />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{messages.join(" ")}</TooltipContent>
    </Tooltip>
  )
}
