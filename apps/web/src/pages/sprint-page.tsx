import { CalendarRangeIcon, PlusIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Navigate, useNavigate, useParams } from "react-router"

import { ApiError } from "@/api/api-error"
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
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Spinner } from "@/components/ui/spinner"
import { InlineDelete } from "@/sprints/inline-delete"
import { SprintInterval } from "@/sprints/sprint-interval"
import {
  getSprintDayNumber,
  getSprintLengthDays,
  getSprintStatus,
} from "@/sprints/sprint-utils"
import { SprintStatusBadge } from "@/sprints/sprint-status-badge"
import {
  useCreateSprint,
  useDeleteSprint,
  useSprint,
  type Sprint,
} from "@/sprints/use-sprints"

function SprintDetails({ sprint }: { sprint: Sprint }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const remove = useDeleteSprint()

  const status = getSprintStatus(sprint)
  const lengthDays = getSprintLengthDays(sprint)

  function handleDelete() {
    remove.mutate(sprint.id!, { onSuccess: () => navigate("/sprints") })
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

function NoActiveSprint() {
  const { t } = useTranslation()
  const navigate = useNavigate()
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
        <Button
          disabled={create.isPending}
          onClick={() => create.mutate(undefined, { onSuccess: () => navigate("/sprints") })}
        >
          {create.isPending ? <Spinner data-icon="inline-start" /> : <PlusIcon data-icon="inline-start" />}
          {t("sprints.create")}
        </Button>
      </EmptyContent>
    </Empty>
  )
}

export function SprintPage() {
  const { id } = useParams()
  const { t } = useTranslation()
  const sprint = useSprint(id ?? "current")

  if (sprint.isPending) {
    return <Spinner className="size-6" />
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
