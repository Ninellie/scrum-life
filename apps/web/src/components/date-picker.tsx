import { useState } from "react"
import { CalendarIcon } from "lucide-react"
import { enUS, ru } from "react-day-picker/locale"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

function parseIsoDate(value: string) {
  const [year, month, day] = value.split("-").map(Number)
  return new Date(year, month - 1, day)
}

function toIsoDate(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${date.getFullYear()}-${month}-${day}`
}

type DatePickerProps = {
  value: string
  onChange: (value: string) => void
  invalid?: boolean
  compact?: boolean
  variant?: "outline" | "ghost"
  size?: "default" | "xs"
  "aria-label": string
}

const COMPACT_FORMAT: Intl.DateTimeFormatOptions = {
  day: "2-digit",
  month: "2-digit",
  year: "2-digit",
}

export function DatePicker({
  value,
  onChange,
  invalid,
  compact,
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
          className="w-full justify-start font-normal"
        >
          <CalendarIcon />
          {new Intl.DateTimeFormat(
            i18n.language,
            compact ? COMPACT_FORMAT : { dateStyle: "medium" }
          ).format(selected)}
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
