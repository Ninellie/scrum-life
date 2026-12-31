import { useCallback, useEffect, useState } from "react"
import {
  CalendarRangeIcon,
  CheckIcon,
  ChevronDownIcon,
  ClipboardListIcon,
  PlusIcon,
  SettingsIcon,
  XIcon,
} from "lucide-react"
import { useTranslation } from "react-i18next"
import { Navigate, useNavigate, useParams } from "react-router"
import { toast } from "sonner"

import { ApiError } from "@/api/api-error"
import { todayLocal } from "@/budget/budget-utils"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import { Spinner } from "@/components/ui/spinner"
import { InlineDelete } from "@/sprints/inline-delete"
import {
  clearLastSprintId,
  readLastSprintId,
  writeLastSprintId,
} from "@/sprints/last-sprint-storage"
import { SprintBoard } from "@/sprints/sprint-board"
import { SprintCharts } from "@/sprints/sprint-charts"
import { SprintDaysPanel } from "@/sprints/sprint-days-panel"
import { SprintGoals } from "@/sprints/sprint-goals"
import { SprintInterval } from "@/sprints/sprint-interval"
import { SprintPlanning } from "@/sprints/sprint-planning"
import { SprintTimeline } from "@/sprints/sprint-timeline"
import { closestSprint, getSprintStatus } from "@/sprints/sprint-utils"
import {
  useCreateSprint,
  useDeleteSprint,
  useRelativeSprint,
  useSettings,
  useSprint,
  useSprintList,
  useUpdateSettings,
  type Sprint,
} from "@/sprints/use-sprints"
import { TaskPanel } from "@/tasks/task-panel"
import { TaskScopeFilter } from "@/tasks/task-scope-filter"
import { EMPTY_SCOPE, type TaskScope } from "@/tasks/task-utils"
import { useTaskCompletion } from "@/tasks/use-task-completion"

const SPRINT_LENGTH_WEEKS = [1, 2, 3, 4, 5, 6, 7, 8] as const

function SprintLengthField() {
  const { t } = useTranslation()
  const settings = useSettings()
  const update = useUpdateSettings()
  const savedValue = settings.data?.sprintLengthWeeks
  const options =
    savedValue && !SPRINT_LENGTH_WEEKS.includes(savedValue as (typeof SPRINT_LENGTH_WEEKS)[number])
      ? [...SPRINT_LENGTH_WEEKS, savedValue].toSorted((a, b) => a - b)
      : SPRINT_LENGTH_WEEKS
  const error =
    update.error instanceof ApiError
      ? update.error.fieldErrors.sprintLengthWeeks?.map((message) => ({ message }))
      : undefined

  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor="sprintLength">{t("sprints.lengthLabel")}</FieldLabel>
      <div className="flex items-center gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              id="sprintLength"
              type="button"
              variant="toolbar"
              size="xs"
              className="h-6 w-full justify-between rounded-lg bg-input/50 px-2 text-sm font-normal hover:bg-input/50"
              disabled={settings.isPending || update.isPending}
              aria-invalid={Boolean(error)}
            >
              <span>{savedValue ?? ""}</span>
              <ChevronDownIcon className="text-muted-foreground" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            className="min-w-0 w-(--radix-dropdown-menu-trigger-width) p-1"
          >
            <DropdownMenuRadioGroup
              value={savedValue != null ? String(savedValue) : undefined}
              onValueChange={(value) => {
                const weeks = Number(value)
                if (weeks !== savedValue) {
                  update.mutate(weeks)
                }
              }}
            >
              {options.map((weeks) => (
                <DropdownMenuRadioItem
                  key={weeks}
                  value={String(weeks)}
                  className="h-6 rounded-lg py-0 pr-7 pl-2 text-sm font-normal"
                >
                  {weeks}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        {update.isPending ? <Spinner /> : null}
      </div>
      <FieldError errors={error} />
    </Field>
  )
}

function SprintSettings() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="toolbar"
          size="icon-sm"
          aria-label={t("sprints.settings")}
          aria-pressed={open}
        >
          <SettingsIcon />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 max-w-[calc(100vw-2rem)]">
        <div className="flex items-center justify-between gap-2">
          <p className="font-medium">{t("sprints.settings")}</p>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="size-7 bg-secondary"
            aria-label={t("common.close")}
            onClick={() => setOpen(false)}
          >
            <XIcon />
          </Button>
        </div>
        <SprintLengthField />
      </PopoverContent>
    </Popover>
  )
}

function NoSprint({ title, description }: { title: string; description: string }) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <CalendarRangeIcon />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}

/** Dates and removal of the sprint itself; only offered while planning. */
function SprintEditor({ sprint }: { sprint: Sprint }) {
  const navigate = useNavigate()
  const remove = useDeleteSprint()

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <SprintInterval key={sprint.id} sprint={sprint} />
      <InlineDelete
        isPending={remove.isPending}
        onConfirm={() =>
          remove.mutate(sprint.id!, {
            onSuccess: () => {
              clearLastSprintId()
              navigate("/sprints")
            },
          })
        }
      />
    </div>
  )
}
function SprintRouteSync({ id }: { id: string }) {
  const sprint = useSprint(id)
  const sprintId = sprint.data?.id

  useEffect(() => {
    if (sprintId) {
      writeLastSprintId(sprintId)
    }
  }, [sprintId])

  useEffect(() => {
    if (sprint.isSuccess && sprint.data === null && id !== "current") {
      clearLastSprintId()
    }
  }, [id, sprint.data, sprint.isSuccess])

  if (sprint.isSuccess && sprint.data === null && id !== "current") {
    return <Navigate to="/sprints" replace />
  }

  return null
}

function DefaultSprintRedirect() {
  const today = todayLocal()
  const current = useSprint("current", today)
  const needClosest = current.isSuccess && current.data === null
  const previous = useRelativeSprint(-1, today, needClosest)
  const next = useRelativeSprint(1, today, needClosest)

  if (current.isPending) {
    return null
  }

  if (current.data?.id) {
    return <Navigate to={`/sprints/${current.data.id}`} replace />
  }

  if (previous.isPending || next.isPending) {
    return null
  }

  const closest = closestSprint(previous.data ?? null, next.data ?? null, today)
  if (closest?.id) {
    return <Navigate to={`/sprints/${closest.id}`} replace />
  }

  return null
}

export function SprintsPage() {
  const { id } = useParams()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const list = useSprintList()
  const create = useCreateSprint()
  const sprintQuery = useSprint(id ?? "current", undefined, Boolean(id))
  const completion = useTaskCompletion({ moves: true })
  const [centerNonce, setCenterNonce] = useState(0)
  const [planning, setPlanning] = useState(false)
  const [scope, setScope] = useState<TaskScope>(EMPTY_SCOPE)
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null)
  const [createdTaskId, setCreatedTaskId] = useState<string | null>(null)
  const closeTask = useCallback(() => setSelectedTaskId(null), [])
  const openCreatedTask = useCallback((taskId: string) => {
    setCreatedTaskId(taskId)
    setSelectedTaskId(taskId)
  }, [])

  const sprints = list.data?.pages.flatMap((page) => page.items ?? []) ?? []
  const sprint = id ? (sprintQuery.data ?? null) : null
  const lastSprintId = id ? null : readLastSprintId()

  if (!id && lastSprintId) {
    return <Navigate to={`/sprints/${lastSprintId}`} replace />
  }

  return (
    <div className="relative flex min-h-0 flex-1">
      <div className="@container min-w-0 flex-1 overflow-y-auto px-3 pb-6 md:px-6">
        <div className="flex flex-col gap-3 pt-3 md:pt-5">
          {list.isPending ? <Spinner className="size-6" /> : null}

          {sprints.length > 0 ? (
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <SprintTimeline
                  sprints={sprints}
                  selectedId={id}
                  centerNonce={centerNonce}
                  hasMore={Boolean(list.hasNextPage)}
                  loadingMore={list.isFetchingNextPage}
                  onLoadMore={() => void list.fetchNextPage()}
                />
              </div>
              <Button
                type="button"
                variant="toolbar"
                size="sm"
                className="text-primary hover:text-primary"
                onClick={() => {
                  const currentSprint = sprints.find(
                    (item) => getSprintStatus(item, todayLocal()) === "current"
                  )
                  navigate(currentSprint ? `/sprints/${currentSprint.id}` : "/sprints/current")
                  setCenterNonce((value) => value + 1)
                }}
              >
                {t("sprints.current")}
              </Button>
            </div>
          ) : null}

          {sprint ? <SprintDaysPanel sprint={sprint} /> : null}

          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {sprint ? <TaskScopeFilter scope={scope} onChange={setScope} /> : null}
              {sprint && planning ? <SprintEditor sprint={sprint} /> : null}
              <div className="ml-auto flex items-center gap-2">
                {sprint ? (
                  <Button
                    type="button"
                    size="sm"
                    variant={planning ? "default" : "toolbar"}
                    aria-pressed={planning}
                    onClick={() => setPlanning((value) => !value)}
                  >
                    {planning ? (
                      <CheckIcon data-icon="inline-start" />
                    ) : (
                      <ClipboardListIcon data-icon="inline-start" />
                    )}
                    {planning ? t("sprints.planning.finish") : t("sprints.planning.start")}
                  </Button>
                ) : null}
                <SprintSettings />
                <Button
                  size="icon"
                  aria-label={t("sprints.create")}
                  className="size-[30px] bg-chart-2 text-background hover:bg-chart-2/80"
                  disabled={create.isPending}
                  onClick={() =>
                    create.mutate(undefined, {
                      onSuccess: (created) => navigate(`/sprints/${created.id}`),
                      onError: (error) => toast.error(error.message),
                    })
                  }
                >
                  {create.isPending ? <Spinner /> : <PlusIcon />}
                </Button>
              </div>
            </div>
            <Separator />
          </div>
        </div>

        {sprint ? (
          <>
            <div className="sticky top-0 z-10">
              <SprintGoals
                key={sprint.id}
                sprintId={sprint.id!}
                editing={planning}
                onEdit={() => setPlanning(true)}
              />
            </div>
            <div className="flex flex-col gap-5 pt-4">
              {planning ? (
                <SprintPlanning
                  sprint={sprint}
                  scope={scope}
                  selectedId={selectedTaskId}
                  completion={completion}
                  onOpen={setSelectedTaskId}
                  onCreated={openCreatedTask}
                />
              ) : (
                <>
                  <SprintCharts sprint={sprint} />
                  <SprintBoard
                    sprint={sprint}
                    scope={scope}
                    selectedId={selectedTaskId}
                    completion={completion}
                    onOpen={setSelectedTaskId}
                    onPlan={() => setPlanning(true)}
                  />
                </>
              )}
            </div>
          </>
        ) : null}

        {list.isSuccess && sprints.length === 0 ? (
          <NoSprint title={t("sprints.emptyTitle")} description={t("sprints.emptyDescription")} />
        ) : null}
        {sprints.length > 0 && id === "current" && sprintQuery.data === null ? (
          <NoSprint
            title={t("sprints.noCurrentTitle")}
            description={t("sprints.noCurrentDescription")}
          />
        ) : null}
        {list.isError || sprintQuery.isError ? (
          <Alert variant="destructive" className="mt-4">
            <AlertDescription>{t("common.error")}</AlertDescription>
          </Alert>
        ) : null}
      </div>

      {selectedTaskId ? (
        <TaskPanel
          taskId={selectedTaskId}
          focusName={selectedTaskId === createdTaskId}
          onToggle={completion.toggle}
          onClose={closeTask}
        />
      ) : null}

      {id ? <SprintRouteSync id={id} /> : <DefaultSprintRedirect />}
    </div>
  )
}
