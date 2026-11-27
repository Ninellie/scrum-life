import { useState, type ComponentProps, type KeyboardEvent } from "react"

import { cn } from "@/lib/utils"

const CELL_INPUT_CLASS =
  "h-6 w-full min-w-0 rounded-md bg-transparent px-2 text-sm outline-none transition-colors placeholder:text-muted-foreground hover:bg-muted focus:bg-background focus:ring-2 focus:ring-ring/50 aria-invalid:ring-2 aria-invalid:ring-destructive/50"

export function CellInput({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(CELL_INPUT_CLASS, className)} {...props} />
}

type CommitInputProps = Omit<ComponentProps<"input">, "value" | "onChange"> & {
  value: string
  onCommit: (next: string) => Promise<unknown> | void
}

export function CommitInput({ value, onCommit, onBlur, onKeyDown, ...props }: CommitInputProps) {
  const [draft, setDraft] = useState<string | null>(null)

  async function commit() {
    if (draft === null) {
      return
    }

    if (draft === value) {
      setDraft(null)
      return
    }

    try {
      await onCommit(draft)
      setDraft(null)
    } catch {
      // The caller shows the error; the draft stays so the user can correct it.
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    onKeyDown?.(event)
    if (event.key === "Enter") {
      event.currentTarget.blur()
    } else if (event.key === "Escape") {
      setDraft(null)
      event.currentTarget.blur()
    }
  }

  return (
    <CellInput
      {...props}
      value={draft ?? value}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={(event) => {
        onBlur?.(event)
        void commit()
      }}
      onKeyDown={handleKeyDown}
    />
  )
}
