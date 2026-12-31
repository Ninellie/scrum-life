import { useState } from "react"
import { CheckIcon, ChevronsUpDownIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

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
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { cn } from "@/lib/utils"
import { groupByProject, projectColor, sortTasks } from "@/tasks/task-utils"
import { useTaskReferences } from "@/tasks/use-task-references"
import { useTask, useTaskList, type Task } from "@/tasks/use-tasks"

const OPEN_TASKS = { completed: false }

type TaskPickerProps = {
  value: string | null
  onChange: (task: Task | null) => void
}

/** Picks an open task. The list is grouped by project and can be narrowed to one of them. */
export function TaskPicker({ value, onChange }: TaskPickerProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [projectId, setProjectId] = useState("")
  const references = useTaskReferences()
  const { data: selected } = useTask(value)
  const { data: tasks = [], isPending } = useTaskList(OPEN_TASKS, open)

  const groups = [...groupByProject(sortTasks(tasks, references.projects, references.milestones))]
    .map(([id, items]) => ({ id, items, project: references.projects.get(id) }))
    .toSorted((a, b) => (a.project?.name ?? "").localeCompare(b.project?.name ?? ""))
  const activeProjectId = groups.some((group) => group.id === projectId) ? projectId : ""
  const shown = activeProjectId ? groups.filter((group) => group.id === activeProjectId) : groups

  function select(task: Task | null) {
    onChange(task)
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-label={t("tasks.task")}
          aria-expanded={open}
          className="w-full justify-between font-normal"
        >
          {value ? (
            <span className="flex min-w-0 items-center gap-2">
              <span
                className="size-2 shrink-0 rounded-full"
                style={{
                  backgroundColor: projectColor(references.projects.get(selected?.projectId ?? "")),
                }}
              />
              <span className="truncate">{selected?.name || t("tasks.untitled")}</span>
            </span>
          ) : (
            <span className="truncate text-muted-foreground">{t("tasks.noTask")}</span>
          )}
          <ChevronsUpDownIcon className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-96 max-w-[calc(100vw-2rem)] gap-0 p-0" align="end">
        {groups.length > 1 ? (
          <ToggleGroup
            type="single"
            variant="toolbar"
            size="sm"
            spacing={1}
            value={activeProjectId}
            aria-label={t("tasks.projects")}
            className="max-h-28 w-full flex-wrap overflow-y-auto border-b p-2"
            onValueChange={setProjectId}
          >
            {groups.map(({ id, project }) => (
              <ToggleGroupItem key={id} value={id} className="h-6 max-w-full gap-1.5 px-2 text-xs">
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: projectColor(project) }}
                />
                <span className="truncate">{project?.name}</span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        ) : null}
        <Command>
          <CommandInput placeholder={t("budget.filter.search")} />
          <CommandList>
            {isPending ? null : <CommandEmpty>{t("budget.filter.nothingFound")}</CommandEmpty>}
            {value ? (
              <CommandGroup>
                <CommandItem value="__clear__" onSelect={() => select(null)}>
                  <span className="text-muted-foreground">{t("tasks.noTask")}</span>
                </CommandItem>
              </CommandGroup>
            ) : null}
            {shown.map(({ id, items, project }) => (
              <CommandGroup key={id} heading={project?.name}>
                {items.map((task) => (
                  <CommandItem
                    key={task.id}
                    value={`${project?.name ?? ""} ${task.name ?? ""} ${task.id}`}
                    onSelect={() => select(task)}
                  >
                    <CheckIcon className={cn(task.id === value ? "opacity-100" : "opacity-0")} />
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: projectColor(project) }}
                    />
                    <span className="min-w-0 break-words">{task.name || t("tasks.untitled")}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
