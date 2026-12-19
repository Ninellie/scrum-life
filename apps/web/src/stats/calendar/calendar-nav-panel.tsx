import { useState } from "react"
import { enUS, ru } from "react-day-picker/locale"
import { useTranslation } from "react-i18next"

import { parseIsoDate, toIsoDate } from "@/budget/budget-utils"
import { Calendar } from "@/components/ui/calendar"

type CalendarNavPanelProps = {
  /** The days that are currently visible in the grid are highlighted. */
  firstDay: string
  lastDay: string
  onSelectDate: (date: string) => void
}

/** Month overview. A click on a day scrolls the grid to it. */
export function CalendarNavPanel({ firstDay, lastDay, onSelectDate }: CalendarNavPanelProps) {
  const { i18n } = useTranslation()
  const [month, setMonth] = useState(() => parseIsoDate(firstDay))
  const [shownMonth, setShownMonth] = useState(firstDay.slice(0, 7))

  // Follows the grid when it scrolls into another month.
  if (shownMonth !== firstDay.slice(0, 7)) {
    setShownMonth(firstDay.slice(0, 7))
    setMonth(parseIsoDate(firstDay))
  }

  return (
    <Calendar
      mode="single"
      locale={i18n.language === "ru" ? ru : enUS}
      weekStartsOn={1}
      month={month}
      onMonthChange={setMonth}
      modifiers={{ visible: { from: parseIsoDate(firstDay), to: parseIsoDate(lastDay) } }}
      modifiersClassNames={{ visible: "bg-primary/15 first:rounded-l-lg last:rounded-r-lg" }}
      onDayClick={(day) => onSelectDate(toIsoDate(day))}
      className="w-full bg-transparent p-0 [--cell-size:--spacing(8)]"
    />
  )
}
