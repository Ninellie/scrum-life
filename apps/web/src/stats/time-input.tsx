import { useState, type ComponentProps, type KeyboardEvent } from "react"

import { cn } from "@/lib/utils"
import {
  formatMinutes,
  MINUTES_PER_DAY,
  minutesOfDay,
  parseTimeInput,
  STEP_MINUTES,
} from "@/stats/stat-time"

const INPUT_CLASS =
  "h-6 w-full min-w-0 rounded-lg bg-transparent px-2 text-sm tabular-nums outline-none transition-colors placeholder:text-muted-foreground hover:bg-muted focus:bg-background focus:ring-2 focus:ring-ring aria-invalid:ring-2 aria-invalid:ring-destructive/60"

type TimeInputProps = Omit<ComponentProps<"input">, "value" | "onChange" | "type"> & {
  /** "HH:mm" */
  value: string
  onCommit: (value: string) => void
}

/** A time-of-day field with 15-minute steps. Commits on blur or Enter; ArrowUp/ArrowDown move by one step. */
export function TimeInput({
  value,
  onCommit,
  onBlur,
  onKeyDown,
  className,
  ...props
}: TimeInputProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const [invalid, setInvalid] = useState(false)

  function commit() {
    if (draft === null) {
      return
    }

    const parsed = parseTimeInput(draft)
    if (!parsed) {
      setInvalid(true)
      return
    }

    setDraft(null)
    setInvalid(false)
    if (parsed !== value) {
      onCommit(parsed)
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    onKeyDown?.(event)

    if (event.key === "Enter") {
      event.currentTarget.blur()
    } else if (event.key === "Escape") {
      setDraft(null)
      setInvalid(false)
      event.currentTarget.blur()
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault()
      const base = parseTimeInput(draft ?? value) ?? value
      const direction = event.key === "ArrowUp" ? 1 : -1
      const next =
        (minutesOfDay(base) + direction * STEP_MINUTES + MINUTES_PER_DAY) % MINUTES_PER_DAY
      setDraft(null)
      setInvalid(false)
      onCommit(formatMinutes(next))
    }
  }

  return (
    <input
      {...props}
      inputMode="numeric"
      autoComplete="off"
      maxLength={5}
      value={draft ?? value}
      aria-invalid={invalid}
      className={cn(INPUT_CLASS, className)}
      onChange={(event) => {
        setDraft(event.target.value)
        setInvalid(false)
      }}
      onFocus={(event) => event.currentTarget.select()}
      onBlur={(event) => {
        onBlur?.(event)
        commit()
      }}
      onKeyDown={handleKeyDown}
    />
  )
}
