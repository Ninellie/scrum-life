import { useCallback, useState } from "react"
import { DownloadIcon, EllipsisIcon, PlusIcon, UploadIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Separator } from "@/components/ui/separator"
import { Toggle } from "@/components/ui/toggle"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { TaskPanel } from "@/tasks/task-panel"
import { TaskScopeFilter } from "@/tasks/task-scope-filter"
import { TASK_STATUSES } from "@/tasks/task-utils"
import { TasksCsvImportDialog } from "@/tasks/tasks-csv-import"
import { TasksTable } from "@/tasks/tasks-table"
import { useAddTask } from "@/tasks/use-add-task"
import { useStoredTaskFilters } from "@/tasks/use-stored-task-filters"
import { useTaskCompletion } from "@/tasks/use-task-completion"
import {
  downloadTasksCsv,
  useTaskPages,
  type TaskFilters,
  type TaskStatus,
} from "@/tasks/use-tasks"

const NO_ITEMS: never[] = []

function isFiltered(filters: TaskFilters) {
  return (
    filters.backlog ||
    filters.projectIds.length > 0 ||
    filters.milestoneIds.length > 0 ||
    filters.statuses.length > 0
  )
}

function TaskActions({ filters }: { filters: TaskFilters }) {
  const { t } = useTranslation()
  const [importing, setImporting] = useState(false)

  async function handleExport(scope: "filtered" | "all") {
    try {
      await downloadTasksCsv(scope, filters)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("common.error"))
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="toolbar"
            size="icon"
            className="size-[30px]"
            aria-label={t("tasks.more")}
          >
            <EllipsisIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuGroup>
            <DropdownMenuItem onSelect={() => setImporting(true)}>
              <UploadIcon />
              {t("tasks.import.title")}
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={!isFiltered(filters)}
              onSelect={() => void handleExport("filtered")}
            >
              <DownloadIcon />
              {t("tasks.export.filtered")}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void handleExport("all")}>
              <DownloadIcon />
              {t("tasks.export.all")}
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <TasksCsvImportDialog open={importing} onOpenChange={setImporting} />
    </>
  )
}

/** Every task of the user, newest first, with filters by project, milestone and status. */
export function TasksPage() {
  const { t } = useTranslation()
  const { filters, change } = useStoredTaskFilters()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [createdId, setCreatedId] = useState<string | null>(null)
  const closeTask = useCallback(() => setSelectedId(null), [])
  const completion = useTaskCompletion({ moves: false })
  const tasks = useTaskPages(filters)
  const { fetchNextPage } = tasks
  const loadMore = useCallback(() => void fetchNextPage(), [fetchNextPage])
  const addTask = useAddTask(filters, (id) => {
    setCreatedId(id)
    setSelectedId(id)
  })

  return (
    <div className="relative flex min-h-0 flex-1">
      <div className="flex min-w-0 flex-1 flex-col gap-2 overflow-y-auto p-3 md:p-6">
        <div className="flex shrink-0 items-start gap-2">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <TaskScopeFilter
              scope={filters}
              onChange={({ projectIds, milestoneIds }) => change({ projectIds, milestoneIds })}
            />
            <ToggleGroup
              type="multiple"
              variant="toolbar"
              size="sm"
              spacing={1}
              value={filters.statuses}
              aria-label={t("tasks.statusLabel")}
              onValueChange={(statuses) => change({ statuses: statuses as TaskStatus[] })}
            >
              {TASK_STATUSES.map((status) => (
                <ToggleGroupItem key={status} value={status}>
                  {t(`tasks.status.${status}`)}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <Toggle
              variant="toolbar"
              size="sm"
              pressed={filters.backlog}
              onPressedChange={(backlog) => change({ backlog })}
            >
              {t("tasks.onlyBacklog")}
            </Toggle>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <TaskActions filters={filters} />
            <Button
              size="icon"
              aria-label={t("tasks.create")}
              className="size-[30px] bg-chart-2 text-background hover:bg-chart-2/80"
              disabled={addTask.isPending}
              onClick={() => addTask.add(null)}
            >
              <PlusIcon />
            </Button>
          </div>
        </div>
        <Separator />
        <TasksTable
          rows={tasks.data ?? NO_ITEMS}
          selectedId={selectedId}
          completion={completion}
          emptyText={isFiltered(filters) ? t("tasks.nothingFound") : t("tasks.emptyDescription")}
          isPending={tasks.isPending}
          isError={tasks.isError}
          hasMore={tasks.hasNextPage}
          isFetchingMore={tasks.isFetchingNextPage}
          onOpen={setSelectedId}
          onLoadMore={loadMore}
        />
      </div>

      {selectedId ? (
        <TaskPanel
          taskId={selectedId}
          focusName={selectedId === createdId}
          onToggle={completion.toggle}
          onClose={closeTask}
        />
      ) : null}
    </div>
  )
}
