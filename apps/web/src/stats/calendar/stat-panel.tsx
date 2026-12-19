import { useLayoutEffect, useRef } from "react"
import { RotateCcwIcon, Trash2Icon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { collectMessages } from "@/budget/error-messages"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { StatForm } from "@/stats/calendar/stat-form"
import { useStatEditor } from "@/stats/stat-editor"
import type { Stat } from "@/stats/use-stats"

type StatPanelBodyProps = {
  stat: Stat
  focusRequested: boolean
  onFocusHandled: () => void
  onDelete: (stat: Stat) => void
}

function StatPanelBody({ stat, focusRequested, onFocusHandled, onDelete }: StatPanelBodyProps) {
  const { t } = useTranslation()
  const editor = useStatEditor(stat)
  const nameRef = useRef<HTMLInputElement>(null)
  const view = editor.stat

  useLayoutEffect(() => {
    if (focusRequested) {
      const input = nameRef.current
      if (input) {
        input.focus()
        input.setSelectionRange(input.value.length, input.value.length)
      }
      onFocusHandled()
    }
  }, [focusRequested, onFocusHandled])

  return (
    <StatForm
      nameRef={nameRef}
      values={{
        name: view.name ?? null,
        categoryId: view.categoryId ?? null,
        startAt: view.startAt!,
        durationMinutes: view.durationMinutes!,
        description: view.description ?? null,
      }}
      error={editor.error}
      onChange={editor.edit}
      alert={
        editor.error ? (
          <Alert variant="destructive">
            <AlertDescription className="flex items-center justify-between gap-2">
              <span>{collectMessages(editor.error).join(" ") || t("stats.saveFailed")}</span>
              <Button size="xs" variant="outline" onClick={editor.retry}>
                <RotateCcwIcon data-icon="inline-start" />
                {t("stats.retry")}
              </Button>
            </AlertDescription>
          </Alert>
        ) : null
      }
      footer={
        <div className="flex items-center justify-between gap-2">
          <span className="flex h-6 items-center gap-1.5 text-xs text-muted-foreground">
            {editor.isSaving ? (
              <>
                <Spinner className="size-3" />
                {t("stats.saving")}
              </>
            ) : null}
          </span>
          <Button variant="ghost" size="sm" onClick={() => onDelete(view)}>
            <Trash2Icon data-icon="inline-start" />
            {t("common.delete")}
          </Button>
        </div>
      }
    />
  )
}

type StatPanelProps = {
  stat: Stat | undefined
  /** Id of a freshly created event whose name field should take focus. */
  focusId: string | null
  onFocusHandled: () => void
  onDelete: (stat: Stat) => void
}

export function StatPanel({ stat, focusId, onFocusHandled, onDelete }: StatPanelProps) {
  const { t } = useTranslation()

  if (!stat) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-center text-sm text-muted-foreground">
        {t("stats.calendar.panelEmpty")}
      </div>
    )
  }

  return (
    <StatPanelBody
      key={stat.id}
      stat={stat}
      focusRequested={focusId === stat.id}
      onFocusHandled={onFocusHandled}
      onDelete={onDelete}
    />
  )
}
