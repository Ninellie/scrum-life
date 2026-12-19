import { useLayoutEffect, useRef, type KeyboardEvent } from "react"
import { useTranslation } from "react-i18next"

import { StatForm, type StatFormValues } from "@/stats/calendar/stat-form"

/** An event picked on the grid that is created as soon as it gets a name. */
export type Draft = StatFormValues & {
  /** The pointer was released, so the name field takes the focus. */
  committed: boolean
}

type DraftPanelProps = {
  draft: Draft
  onChange: (patch: Partial<StatFormValues>) => void
  onCancel: () => void
}

export function DraftPanel({ draft, onChange, onCancel }: DraftPanelProps) {
  const { t } = useTranslation()
  const nameRef = useRef<HTMLInputElement>(null)

  useLayoutEffect(() => {
    if (draft.committed) {
      nameRef.current?.focus()
    }
  }, [draft.committed])

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      onCancel()
    }
  }

  return (
    <StatForm
      liveName
      nameRef={nameRef}
      values={draft}
      onChange={onChange}
      onNameKeyDown={handleKeyDown}
      onNameBlur={() => {
        if (!draft.name?.trim()) {
          onCancel()
        }
      }}
      footer={<p className="text-xs text-muted-foreground">{t("stats.calendar.draftHint")}</p>}
    />
  )
}
