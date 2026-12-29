import { useEffect, useState } from "react"
import { CalendarRangeIcon, ChevronDownIcon, PlusIcon, SettingsIcon, XIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Navigate, useNavigate, useParams } from "react-router"

import { ApiError } from "@/api/api-error"
import { todayLocal } from "@/budget/budget-utils"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Empty,
  EmptyContent,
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
import { SprintDaysPanel } from "@/sprints/sprint-days-panel"
import { SprintInterval } from "@/sprints/sprint-interval"
import { SprintStatusBadge } from "@/sprints/sprint-status-badge"
import { SprintTimeline } from "@/sprints/sprint-timeline"
import {
  closestSprint,
  getSprintDayNumber,
  getSprintLengthDays,
  getSprintStatus,
} from "@/sprints/sprint-utils"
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

function SprintDetails({ sprint }: { sprint: Sprint }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const remove = useDeleteSprint()

  const status = getSprintStatus(sprint)
  const lengthDays = getSprintLengthDays(sprint)

  function handleDelete() {
    remove.mutate(sprint.id!, {
      onSuccess: () => {
        clearLastSprintId()
        navigate("/sprints")
      },
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-3 text-xl">
          <SprintStatusBadge status={status} />
          <SprintInterval sprint={sprint} />
        </CardTitle>
        <CardDescription>
          {t("sprints.weeks", { count: lengthDays / 7 })}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex items-center justify-between gap-4">
        {status === "current" ? (
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <span className="text-sm text-muted-foreground">
              {t("sprints.dayOf", { day: getSprintDayNumber(sprint), total: lengthDays })}
            </span>
            <div className="h-2 max-w-md overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary"
                style={{
                  width: `${Math.min(100, (getSprintDayNumber(sprint) / lengthDays) * 100)}%`,
                }}
              />
            </div>
          </div>
        ) : (
          <span />
        )}
        <InlineDelete isPending={remove.isPending} onConfirm={handleDelete} />
      </CardContent>
    </Card>
  )
}

function SprintDaysSection({ id }: { id: string }) {
  const sprint = useSprint(id)

  if (!sprint.data) {
    return null
  }

  return <SprintDaysPanel sprint={sprint.data} />
}

function NoActiveSprint() {
  const { t } = useTranslation()
  const create = useCreateSprint()
  const error = create.error instanceof ApiError ? create.error : null

  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <CalendarRangeIcon />
        </EmptyMedia>
        <EmptyTitle>{t("sprints.noCurrentTitle")}</EmptyTitle>
        <EmptyDescription>{t("sprints.noCurrentDescription")}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        ) : null}
        <Button disabled={create.isPending} onClick={() => create.mutate()}>
          {create.isPending ? <Spinner data-icon="inline-start" /> : <PlusIcon data-icon="inline-start" />}
          {t("sprints.create")}
        </Button>
      </EmptyContent>
    </Empty>
  )
}

function SprintSection({ id }: { id: string }) {
  const { t } = useTranslation()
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

  if (sprint.isPending) {
    return null
  }

  if (sprint.isError) {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          {sprint.error instanceof ApiError ? sprint.error.message : t("common.error")}
        </AlertDescription>
      </Alert>
    )
  }

  if (sprint.data === null) {
    return id === "current" ? <NoActiveSprint /> : <Navigate to="/sprints" replace />
  }

  return <SprintDetails sprint={sprint.data} />
}

function DefaultSprintRedirect() {
  const { t } = useTranslation()
  const today = todayLocal()
  const current = useSprint("current", today)
  const needClosest = current.isSuccess && current.data === null
  const previous = useRelativeSprint(-1, today, needClosest)
  const next = useRelativeSprint(1, today, needClosest)

  if (current.isPending) {
    return null
  }

  if (current.isError) {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          {current.error instanceof ApiError ? current.error.message : t("common.error")}
        </AlertDescription>
      </Alert>
    )
  }

  if (current.data?.id) {
    return <Navigate to={`/sprints/${current.data.id}`} replace />
  }

  if (previous.isPending || next.isPending) {
    return null
  }

  if (previous.isError || next.isError) {
    const error = previous.error ?? next.error
    return (
      <Alert variant="destructive">
        <AlertDescription>
          {error instanceof ApiError ? error.message : t("common.error")}
        </AlertDescription>
      </Alert>
    )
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
  const list = useSprintList()
  const create = useCreateSprint()

  const sprints = list.data?.pages.flatMap((page) => page.items ?? []) ?? []
  const createError = create.error instanceof ApiError ? create.error : null
  const lastSprintId = id ? null : readLastSprintId()
  const navigate = useNavigate()
  const [centerNonce, setCenterNonce] = useState(0)

  if (!id && lastSprintId) {
    return <Navigate to={`/sprints/${lastSprintId}`} replace />
  }

  return (
    <div className="flex min-h-full flex-col gap-4">
      <div className="flex flex-col gap-2">
        {list.isPending ? <Spinner className="size-6" /> : null}

        {list.isSuccess && sprints.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <CalendarRangeIcon />
              </EmptyMedia>
              <EmptyTitle>{t("sprints.emptyTitle")}</EmptyTitle>
              <EmptyDescription>{t("sprints.emptyDescription")}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : null}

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
                  (sprint) => getSprintStatus(sprint) === "current"
                )
                navigate(currentSprint ? `/sprints/${currentSprint.id}` : "/sprints/current")
                setCenterNonce((value) => value + 1)
              }}
            >
              {t("sprints.current")}
            </Button>
          </div>
        ) : null}

        {list.isFetchingNextPage ? <Spinner className="size-6" /> : null}
      </div>

      {id ? <SprintDaysSection id={id} /> : null}

      <div className="flex flex-col gap-2">
        <div className="flex shrink-0 items-center gap-2">
          <div className="min-w-0 flex-1" />
          <div className="flex shrink-0 items-center gap-2">
            <SprintSettings />
            <Button
              size="icon"
              aria-label={t("sprints.create")}
              className="size-[30px] bg-chart-2 text-background hover:bg-chart-2/80"
              disabled={create.isPending}
              onClick={() => create.mutate()}
            >
              {create.isPending ? <Spinner /> : <PlusIcon />}
            </Button>
          </div>
        </div>
        <Separator />

        {createError ? (
          <Alert variant="destructive">
            <AlertDescription>{createError.message}</AlertDescription>
          </Alert>
        ) : null}
      </div>

      {id ? <SprintSection id={id} /> : <DefaultSprintRedirect />}
    </div>
  )
}
