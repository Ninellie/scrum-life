import { CheckIcon, ChevronDownIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"

export type FilterOption = { id: string; name: string; color?: string }

type MultiSelectFilterProps = {
  label: string
  options: FilterOption[]
  selected: string[]
  onChange: (selected: string[]) => void
}

export function MultiSelectFilter({ label, options, selected, onChange }: MultiSelectFilterProps) {
  const { t } = useTranslation()
  const selectedSet = new Set(selected)

  function toggle(id: string) {
    onChange(selectedSet.has(id) ? selected.filter((item) => item !== id) : [...selected, id])
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="toolbar"
          size="sm"
          className="font-normal"
          aria-pressed={selected.length > 0}
        >
          {label}
          {selected.length > 0 ? <Badge>{selected.length}</Badge> : null}
          <ChevronDownIcon className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 max-w-[calc(100vw-2rem)] gap-0 p-0" align="start">
        <Command>
          <CommandInput placeholder={t("budget.filter.search")} />
          <CommandList>
            <CommandEmpty>{t("budget.filter.nothingFound")}</CommandEmpty>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option.id}
                  value={`${option.name} ${option.id}`}
                  onSelect={() => toggle(option.id)}
                >
                  <CheckIcon className={cn(selectedSet.has(option.id) ? "opacity-100" : "opacity-0")} />
                  {option.color ? (
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: option.color }}
                    />
                  ) : null}
                  <span className="truncate">{option.name}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
        {selected.length > 0 ? (
          <div className="border-t p-1">
            <Button variant="ghost" size="sm" className="w-full" onClick={() => onChange([])}>
              {t("budget.filter.clear")}
            </Button>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  )
}
