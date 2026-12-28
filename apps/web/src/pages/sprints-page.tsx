import { useState } from "react"
import { CalendarRangeIcon, ChevronDownIcon, PlusIcon, SettingsIcon, XIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ApiError } from "@/api/api-error"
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
import { SprintTimeline } from "@/sprints/sprint-timeline"
import {
  useCreateSprint,
  useSettings,
  useSprintList,
  useUpdateSettings,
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

export function SprintsPage() {
  const { t } = useTranslation()
  const list = useSprintList()
  const create = useCreateSprint()

  const sprints = list.data?.pages.flatMap((page) => page.items ?? []) ?? []
  const createError = create.error instanceof ApiError ? create.error : null

  return (
    <div className="flex min-h-full flex-col gap-4">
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
          <SprintTimeline
            sprints={sprints}
            hasMore={Boolean(list.hasNextPage)}
            loadingMore={list.isFetchingNextPage}
            onLoadMore={() => void list.fetchNextPage()}
          />
        ) : null}

        {list.isFetchingNextPage ? <Spinner className="size-6" /> : null}
      </div>
    </div>
  )
}
