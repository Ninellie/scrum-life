import { useState, type FormEvent } from "react"
import { CheckIcon, PencilIcon, XIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Link } from "react-router"

import { ApiError } from "@/api/api-error"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { WeekRangePicker } from "@/components/week-range-picker"
import { Button } from "@/components/ui/button"
import { Field, FieldError } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { formatSprintRange } from "@/sprints/sprint-utils"
import { useUpdateSprint, type Sprint } from "@/sprints/use-sprints"

function toFieldMessages(messages: string[] | undefined) {
  return messages?.map((message) => ({ message }))
}

function IntervalForm({ sprint, onDone }: { sprint: Sprint; onDone: () => void }) {
  const { t } = useTranslation()
  const update = useUpdateSprint()
  const [startDate, setStartDate] = useState(sprint.startDate!)
  const [endDate, setEndDate] = useState(sprint.endDate!)

  const error = update.error instanceof ApiError ? update.error : null
  const fieldErrors = error?.fieldErrors ?? {}
  const hasFieldErrors = Object.keys(fieldErrors).length > 0

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    update.mutate({ id: sprint.id!, startDate, endDate }, { onSuccess: onDone })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Field data-invalid={hasFieldErrors} className="w-auto">
          <WeekRangePicker
            aria-label={t("sprints.interval")}
            startDate={startDate}
            endDate={endDate}
            invalid={hasFieldErrors}
            onChange={(start, end) => {
              setStartDate(start)
              setEndDate(end)
            }}
          />
        </Field>
        <Button type="submit" size="icon" aria-label={t("common.save")} disabled={update.isPending}>
          {update.isPending ? <Spinner /> : <CheckIcon />}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("common.cancel")}
          disabled={update.isPending}
          onClick={onDone}
        >
          <XIcon />
        </Button>
      </div>
      <FieldError errors={toFieldMessages(fieldErrors.startDate)} />
      <FieldError errors={toFieldMessages(fieldErrors.endDate)} />
      {error && !hasFieldErrors ? (
        <Alert variant="destructive">
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      ) : null}
    </form>
  )
}

type SprintIntervalProps = {
  sprint: Sprint
  linkTo?: string
}

export function SprintInterval({ sprint, linkTo }: SprintIntervalProps) {
  const { t, i18n } = useTranslation()
  const [isEditing, setIsEditing] = useState(false)

  if (isEditing) {
    return <IntervalForm sprint={sprint} onDone={() => setIsEditing(false)} />
  }

  const range = formatSprintRange(sprint, i18n.language)

  return (
    <span className="flex items-center gap-1">
      {linkTo ? (
        <Link to={linkTo} className="font-medium">
          {range}
        </Link>
      ) : (
        <span>{range}</span>
      )}
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={t("common.edit")}
        onClick={() => setIsEditing(true)}
      >
        <PencilIcon />
      </Button>
    </span>
  )
}
