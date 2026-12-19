import { useState } from "react"
import { ChevronDownIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import type { Period } from "@/budget/filters"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { SprintStatusBadge } from "@/sprints/sprint-status-badge"
import { formatSprintRange, getSprintStatus } from "@/sprints/sprint-utils"
import { useSprint, useSprintList, type Sprint } from "@/sprints/use-sprints"
import { cn } from "@/lib/utils"

type SprintFilterProps = {
  period: Period
  onSelect: (period: Period) => void
  /** Local date (yyyy-MM-dd) that defines the current sprint; defaults to the UTC date. */
  currentDate?: string
  /** Called instead of onSelect when the Current button is pressed. */
  onSelectCurrent?: () => void
}

function toPeriod(sprint: Sprint): Period {
  return { from: sprint.startDate!, to: sprint.endDate! }
}

export function SprintFilter({
  period,
  onSelect,
  currentDate,
  onSelectCurrent,
}: SprintFilterProps) {
  const { i18n, t } = useTranslation()
  const [open, setOpen] = useState(false)
  const list = useSprintList()
  const current = useSprint("current", currentDate)

  const sprints = list.data?.pages.flatMap((page) => page.items ?? []) ?? []
  const selectedIndex = sprints.findIndex(
    (sprint) => sprint.startDate === period.from && sprint.endDate === period.to
  )
  const currentIndex = current.data
    ? sprints.findIndex((sprint) => sprint.id === current.data?.id)
    : -1
  const baseIndex = selectedIndex >= 0 ? selectedIndex : currentIndex

  const older = baseIndex >= 0 ? sprints[baseIndex + 1] : undefined
  const newer = baseIndex > 0 ? sprints[baseIndex - 1] : undefined
  const canLoadOlder = baseIndex === sprints.length - 1 && Boolean(list.hasNextPage)

  function selectSprint(sprint: Sprint) {
    onSelect(toPeriod(sprint))
  }

  const selected = selectedIndex >= 0 ? sprints[selectedIndex] : undefined

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={cn("font-normal", selected && "border-primary/50 bg-primary/5")}
        >
          {selected ? formatSprintRange(selected, i18n.language) : t("budget.filter.sprint")}
          <ChevronDownIcon className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 gap-2 p-2" align="start">
        <div className="grid grid-cols-3 gap-1">
          <Button
            variant="outline"
            size="xs"
            disabled={!current.data}
            onClick={() => {
              if (onSelectCurrent) {
                onSelectCurrent()
              } else if (current.data) {
                selectSprint(current.data)
              }
            }}
          >
            {t("budget.filter.current")}
          </Button>
          <Button
            variant="outline"
            size="xs"
            disabled={!older && !canLoadOlder}
            onClick={() => (older ? selectSprint(older) : void list.fetchNextPage())}
          >
            {t("budget.filter.previous")}
          </Button>
          <Button
            variant="outline"
            size="xs"
            disabled={!newer}
            onClick={() => newer && selectSprint(newer)}
          >
            {t("budget.filter.next")}
          </Button>
        </div>
        <ul className="flex max-h-64 flex-col gap-0.5 overflow-y-auto">
          {sprints.map((sprint) => {
            const isSelected = sprint.id === selected?.id

            return (
              <li key={sprint.id}>
                <button
                  type="button"
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm outline-none hover:bg-muted focus-visible:bg-muted",
                    isSelected && "bg-muted font-medium"
                  )}
                  onClick={() => {
                    selectSprint(sprint)
                    setOpen(false)
                  }}
                >
                  <span className="truncate">{formatSprintRange(sprint, i18n.language)}</span>
                  <SprintStatusBadge status={getSprintStatus(sprint, currentDate)} />
                </button>
              </li>
            )
          })}
        </ul>
        {list.hasNextPage ? (
          <Button
            variant="ghost"
            size="sm"
            disabled={list.isFetchingNextPage}
            onClick={() => void list.fetchNextPage()}
          >
            {t("common.loadMore")}
            {list.isFetchingNextPage ? <Badge variant="secondary">…</Badge> : null}
          </Button>
        ) : null}
      </PopoverContent>
    </Popover>
  )
}
