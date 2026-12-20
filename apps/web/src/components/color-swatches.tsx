import { CheckIcon } from "lucide-react"

import { CATEGORY_PALETTE } from "@/lib/category-colors"
import { cn } from "@/lib/utils"

type ColorSwatchesProps = {
  value: string
  label: string
  disabled?: boolean
  onChange: (color: string) => void
}

export function ColorSwatches({ value, label, disabled, onChange }: ColorSwatchesProps) {
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={label}>
      {CATEGORY_PALETTE.map((swatch) => (
        <button
          key={swatch}
          type="button"
          role="radio"
          aria-checked={value === swatch}
          aria-label={swatch}
          disabled={disabled}
          className={cn(
            "flex size-6 items-center justify-center rounded-full ring-offset-2 ring-offset-muted outline-none focus-visible:ring-2 focus-visible:ring-ring",
            value === swatch && "ring-2 ring-foreground"
          )}
          style={{ backgroundColor: swatch }}
          onClick={() => onChange(swatch)}
        >
          {value === swatch ? <CheckIcon className="size-3 text-black/70" /> : null}
        </button>
      ))}
    </div>
  )
}
