import { useState, type FormEvent } from "react"
import { CalendarRangeIcon, PlusIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ApiError } from "@/api/api-error"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { InlineDelete } from "@/sprints/inline-delete"
import { SprintInterval } from "@/sprints/sprint-interval"
import { getSprintStatus } from "@/sprints/sprint-utils"
import { SprintStatusBadge } from "@/sprints/sprint-status-badge"
import {
  useCreateSprint,
  useDeleteSprint,
  useSettings,
  useSprintList,
  useUpdateSettings,
  type Sprint,
} from "@/sprints/use-sprints"

function SprintLengthField() {
  const { t } = useTranslation()
  const settings = useSettings()
  const update = useUpdateSettings()
  const [draft, setDraft] = useState<string | null>(null)

  const savedValue = settings.data?.sprintLengthWeeks
  const value = draft ?? String(savedValue ?? "")
  const error =
    update.error instanceof ApiError
      ? update.error.fieldErrors.sprintLengthWeeks?.map((message) => ({ message }))
      : undefined

  function commit() {
    const weeks = Number(draft)
    if (draft === null || draft === "" || weeks === savedValue) {
      setDraft(null)
      return
    }

    update.mutate(weeks, { onSettled: () => setDraft(null) })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    commit()
  }

  return (
    <form onSubmit={handleSubmit}>
      <Field data-invalid={Boolean(error)} orientation="horizontal" className="items-center">
        <FieldLabel htmlFor="sprintLength">{t("sprints.lengthLabel")}</FieldLabel>
        <Input
          id="sprintLength"
          type="number"
          min={1}
          max={52}
          className="w-20"
          value={value}
          disabled={settings.isPending}
          aria-invalid={Boolean(error)}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
        />
        {update.isPending ? <Spinner /> : null}
      </Field>
      <FieldError errors={error} className="mt-1" />
    </form>
  )
}

function SprintRow({ sprint }: { sprint: Sprint }) {
  const remove = useDeleteSprint()

  return (
    <div className="flex items-center justify-between gap-4 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <SprintStatusBadge status={getSprintStatus(sprint)} />
        <SprintInterval sprint={sprint} linkTo={`/sprints/${sprint.id}`} />
      </div>
      <InlineDelete
        isPending={remove.isPending}
        onConfirm={() => remove.mutate(sprint.id!)}
      />
    </div>
  )
}

export function SprintsPage() {
  const { t } = useTranslation()
  const list = useSprintList()
  const create = useCreateSprint()

  const sprints = list.data?.pages.flatMap((page) => page.items ?? []) ?? []
  const createError = create.error instanceof ApiError ? create.error : null

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">{t("nav.sprints")}</h1>
        <Button disabled={create.isPending} onClick={() => create.mutate()}>
          {create.isPending ? <Spinner data-icon="inline-start" /> : <PlusIcon data-icon="inline-start" />}
          {t("sprints.create")}
        </Button>
      </div>

      <Card className="px-4 py-3">
        <SprintLengthField />
      </Card>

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
        <Card className="gap-0 divide-y py-0">
          {sprints.map((sprint) => (
            <SprintRow key={sprint.id} sprint={sprint} />
          ))}
        </Card>
      ) : null}

      {list.hasNextPage ? (
        <Button
          variant="outline"
          className="self-start"
          disabled={list.isFetchingNextPage}
          onClick={() => list.fetchNextPage()}
        >
          {list.isFetchingNextPage ? <Spinner data-icon="inline-start" /> : null}
          {t("common.loadMore")}
        </Button>
      ) : null}
    </div>
  )
}
