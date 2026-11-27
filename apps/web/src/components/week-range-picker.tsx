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

function weekStart(date: Date) {
  const offset = (date.getDay() + 6) % 7
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - offset)
}

function weekEnd(date: Date) {
  const start = weekStart(date)
  return new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6)
}

type WeekRangePickerProps = {
  startDate: string
  endDate: string
  onChange: (startDate: string, endDate: string) => void
  invalid?: boolean
  "aria-label": string
}

export function WeekRangePicker({
  startDate,
  endDate,
  onChange,
  invalid,
  "aria-label": ariaLabel,
}: WeekRangePickerProps) {
  const { i18n } = useTranslation()
  const [open, setOpen] = useState(false)
  const [isPickingEnd, setIsPickingEnd] = useState(false)

  const from = parseIsoDate(startDate)
  const to = parseIsoDate(endDate)

  function handleOpenChange(value: boolean) {
    setOpen(value)
    setIsPickingEnd(false)
  }

  function handleDayClick(day: Date) {
    if (!isPickingEnd) {
      onChange(toIsoDate(weekStart(day)), toIsoDate(weekEnd(day)))
      setIsPickingEnd(true)
      return
    }

    const nextStart = weekStart(day) < from ? weekStart(day) : from
    const nextEnd = weekEnd(day) > to ? weekEnd(day) : to
    onChange(toIsoDate(nextStart), toIsoDate(nextEnd))
    setIsPickingEnd(false)
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          aria-label={ariaLabel}
          aria-invalid={invalid}
          className="justify-start font-normal"
        >
          <CalendarIcon />
          {new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium" }).formatRange(from, to)}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="range"
          numberOfMonths={2}
          locale={i18n.language === "ru" ? ru : enUS}
          weekStartsOn={1}
          defaultMonth={from}
          selected={{ from, to }}
          onDayClick={handleDayClick}
        />
      </PopoverContent>
    </Popover>
  )
}
