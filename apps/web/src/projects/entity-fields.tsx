import {
  lazy,
  Suspense,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react"
import { PencilIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"

const Markdown = lazy(() => import("@/tasks/markdown"))

const NAME_MAX_LENGTH = 200
const DESCRIPTION_MAX_LENGTH = 10_000
const DESCRIPTION_BOX =
  "min-h-72 flex-1 rounded-lg px-4 py-3 text-sm leading-relaxed"

export function Property({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </div>
  )
}

export function EntityNameField({
  value,
  autoFocus,
  placeholder,
  ariaLabel,
  maxLength = NAME_MAX_LENGTH,
  onCommit,
}: {
  value: string
  autoFocus: boolean
  placeholder: string
  ariaLabel: string
  maxLength?: number
  onCommit: (name: string) => void
}) {
  const [draft, setDraft] = useState<string | null>(null)

  function commit() {
    if (draft !== null && draft.trim() !== value) {
      onCommit(draft.trim())
    }
    setDraft(null)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" || event.key === "Escape") {
      event.preventDefault()
      event.currentTarget.blur()
    }
  }

  return (
    <textarea
      autoFocus={autoFocus}
      rows={1}
      maxLength={maxLength}
      value={draft ?? value}
      placeholder={placeholder}
      aria-label={ariaLabel}
      className="field-sizing-content w-full min-w-0 resize-none rounded-lg bg-transparent px-2 py-1 text-lg leading-snug font-semibold transition-colors outline-none placeholder:text-muted-foreground hover:bg-muted focus:bg-background focus:ring-2 focus:ring-ring"
      onChange={(event) => setDraft(event.target.value.replace(/\n/g, " "))}
      onBlur={commit}
      onKeyDown={handleKeyDown}
    />
  )
}

export function EntityDescription({
  value,
  onCommit,
}: {
  value: string
  onCommit: (description: string | null) => void
}) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState<string | null>(null)

  function commit() {
    if (draft !== null && draft !== value) {
      onCommit(draft.trim() ? draft : null)
    }
    setDraft(null)
  }

  function handlePreviewClick(event: MouseEvent<HTMLDivElement>) {
    const onLink = event.target instanceof Element && event.target.closest("a")
    if (!onLink && !window.getSelection()?.toString()) {
      setDraft(value)
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-1.5">
      <div className="flex h-6 items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground">
          {t("tasks.description")}
        </span>
        {draft === null ? (
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={t("common.edit")}
            onClick={() => setDraft(value)}
          >
            <PencilIcon />
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">Markdown</span>
        )}
      </div>
      {draft === null ? (
        <div
          className={`${DESCRIPTION_BOX} cursor-text bg-background/60 transition-colors hover:bg-background`}
          onClick={handlePreviewClick}
        >
          {value ? (
            <Suspense fallback={<p className="whitespace-pre-wrap">{value}</p>}>
              <Markdown text={value} />
            </Suspense>
          ) : (
            <p className="text-muted-foreground">
              {t("tasks.descriptionPlaceholder")}
            </p>
          )}
        </div>
      ) : (
        <Textarea
          autoFocus
          maxLength={DESCRIPTION_MAX_LENGTH}
          value={draft}
          aria-label={t("tasks.description")}
          className={`${DESCRIPTION_BOX} bg-background md:text-sm`}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (
              event.key === "Escape" ||
              (event.key === "Enter" && (event.ctrlKey || event.metaKey))
            ) {
              event.preventDefault()
              event.currentTarget.blur()
            }
          }}
        />
      )}
    </div>
  )
}

export const PANEL_ASIDE_CLASS =
  "shrink-0 animate-in overflow-y-auto border-l bg-card duration-200 fade-in-0 slide-in-from-right-4 max-lg:absolute max-lg:inset-y-0 max-lg:right-0 max-lg:z-40 max-lg:w-full max-lg:max-w-xl max-lg:shadow-xl motion-reduce:animate-none lg:w-[min(36rem,42%)]"

export const IGNORED_ESCAPE_TARGETS =
  "input, textarea, [role='dialog'], [role='menu'], [data-slot='popover-content']"
