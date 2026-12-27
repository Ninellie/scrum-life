import { useEffect, useState } from "react"
import { CalendarRangeIcon, XIcon } from "lucide-react"
import { enUS, ru } from "react-day-picker/locale"
import { useTranslation } from "react-i18next"

import type { Period } from "@/budget/filters"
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

type PeriodPickerProps = {
  period: Period
  onChange: (period: Period) => void
}

function useNarrowScreen() {
  const query = "(max-width: 767px)"
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches)

  useEffect(() => {
    const media = window.matchMedia(query)
    const onChange = () => setMatches(media.matches)
    media.addEventListener("change", onChange)
    return () => media.removeEventListener("change", onChange)
  }, [])

  return matches
}

export function PeriodPicker({ period, onChange }: PeriodPickerProps) {
  const { i18n, t } = useTranslation()
  const narrow = useNarrowScreen()
  const from = period.from ? parseIsoDate(period.from) : undefined
  const to = period.to ? parseIsoDate(period.to) : undefined
  const formatter = new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium" })

  let label = t("budget.period.all")
  if (from && to) {
    label = formatter.formatRange(from, to)
  } else if (from) {
    label = t("budget.period.from", { date: formatter.format(from) })
  } else if (to) {
    label = t("budget.period.to", { date: formatter.format(to) })
  }

  return (
    <div className="flex min-w-0 max-w-full items-center gap-1">
      <Popover>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="toolbar"
            size="sm"
            className="max-w-[calc(100vw-5.5rem)] font-normal md:max-w-none"
            aria-pressed={Boolean(from || to)}
          >
            <CalendarRangeIcon />
            <span className="truncate">{label}</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto max-w-[calc(100vw-2rem)] p-0" align="start">
          <Calendar
            mode="range"
            numberOfMonths={narrow ? 1 : 2}
            locale={i18n.language === "ru" ? ru : enUS}
            weekStartsOn={1}
            defaultMonth={from ?? to}
            selected={from || to ? { from, to } : undefined}
            onSelect={(range) =>
              onChange({
                from: range?.from ? toIsoDate(range.from) : undefined,
                to: range?.to ? toIsoDate(range.to) : undefined,
              })
            }
          />
        </PopoverContent>
      </Popover>
      {from || to ? (
        <Button
          type="button"
          variant="toolbar"
          size="icon-sm"
          aria-label={t("budget.period.reset")}
          onClick={() => onChange({})}
        >
          <XIcon />
        </Button>
      ) : null}
    </div>
  )
}
