import type { CSSProperties } from "react"
import { CheckIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { cn } from "@/lib/utils"

type TaskDoneButtonProps = {
  done: boolean
  color: string
  /** Controls when the text is visible, e.g. only on wide cards. */
  labelClassName?: string
  onToggle: () => void
}

/** One press completes the task. */
export function TaskDoneButton({ done, color, labelClassName, onToggle }: TaskDoneButtonProps) {
  const { t } = useTranslation()
  const label = done ? t("tasks.reopen") : t("tasks.done")

  return (
    <button
      type="button"
      aria-pressed={done}
      aria-label={label}
      title={label}
      className="task-done"
      style={{ "--task-color": color } as CSSProperties}
      // The button also sits on cards that can be dragged.
      onPointerDown={(event) => event.stopPropagation()}
      onClick={onToggle}
    >
      <CheckIcon className="size-4" strokeWidth={2.5} />
      {done ? null : <span className={cn(labelClassName)}>{t("tasks.done")}</span>}
    </button>
  )
}
