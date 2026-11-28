import { useState } from "react"
import { CalendarIcon } from "lucide-react"
import { enUS, ru } from "react-day-picker/locale"
import { useTranslation } from "react-i18next"

import { formatDateDotted, parseIsoDate, toIsoDate } from "@/budget/budget-utils"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

type DatePickerProps = {
  value: string
  onChange: (value: string) => void
  invalid?: boolean
  hideIcon?: boolean
  variant?: "outline" | "ghost"
  size?: "default" | "xs"
  "aria-label": string
}

export function DatePicker({
  value,
  onChange,
  invalid,
  hideIcon,
  variant = "outline",
  size = "default",
  "aria-label": ariaLabel,
}: DatePickerProps) {
  const { i18n } = useTranslation()
  const [open, setOpen] = useState(false)
  const selected = parseIsoDate(value)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant={variant}
          size={size}
          aria-label={ariaLabel}
          aria-invalid={invalid}
          className="w-full justify-start font-normal tabular-nums"
        >
          {hideIcon ? null : <CalendarIcon />}
          {formatDateDotted(value)}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          locale={i18n.language === "ru" ? ru : enUS}
          weekStartsOn={1}
          defaultMonth={selected}
          selected={selected}
          onSelect={(date) => {
            if (date) {
              onChange(toIsoDate(date))
              setOpen(false)
            }
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
