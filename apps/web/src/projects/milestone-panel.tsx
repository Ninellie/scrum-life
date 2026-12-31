import { useEffect } from "react"
import { XIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  EntityDescription,
  EntityNameField,
  IGNORED_ESCAPE_TARGETS,
  PANEL_ASIDE_CLASS,
  Property,
} from "@/projects/entity-fields"
import { InlineDelete } from "@/sprints/inline-delete"
import { ProjectPicker } from "@/tasks/project-picker"
import {
  useDeleteMilestone,
  useMilestones,
  useUpdateMilestone,
  type Milestone,
} from "@/tasks/use-tasks"

function MilestoneFields({
  milestone,
  focusName,
  onClose,
}: {
  milestone: Milestone
  focusName: boolean
  onClose: () => void
}) {
  const { t } = useTranslation()
  const update = useUpdateMilestone()
  const remove = useDeleteMilestone()
  const usageCount = milestone.usageCount ?? 0

  function save(
    patch: Partial<Pick<Milestone, "name" | "description" | "projectId">>
  ) {
    update.mutate(
      {
        id: milestone.id!,
        projectId: patch.projectId ?? milestone.projectId!,
        name:
          patch.name === undefined
            ? (milestone.name ?? "")
            : (patch.name ?? ""),
        description:
          patch.description === undefined
            ? (milestone.description ?? null)
            : patch.description,
      },
      { onError: (error) => toast.error(error.message) }
    )
  }

  return (
    <div className="flex min-h-full flex-col gap-4 p-4">
      <div className="flex items-center gap-2">
        <span className="flex-1 text-sm text-muted-foreground">
          {t("tasks.milestone")}
        </span>
        <InlineDelete
          isPending={remove.isPending}
          onConfirm={() => {
            remove.mutate(milestone.id!, {
              onSuccess: onClose,
              onError: (error) => toast.error(error.message),
            })
          }}
        />
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("common.close")}
          onClick={onClose}
        >
          <XIcon />
        </Button>
      </div>

      <EntityNameField
        value={milestone.name ?? ""}
        autoFocus={focusName}
        placeholder={t("tasks.untitledMilestone")}
        ariaLabel={t("tasks.milestone")}
        onCommit={(name) => save({ name: name || null })}
      />

      <div className="grid grid-cols-2 gap-3">
        <Property label={t("tasks.project")}>
          <ProjectPicker
            value={milestone.projectId ?? null}
            onChange={(projectId) => {
              if (usageCount > 0) {
                toast.error(t("projects.milestoneProjectLocked"))
                return
              }
              save({ projectId })
            }}
          />
        </Property>
        <Property label={t("projects.order")}>
          <p className="flex h-9 items-center text-sm tabular-nums">
            {milestone.order ?? "—"}
          </p>
        </Property>
      </div>

      {usageCount > 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("projects.taskCount", { count: usageCount })}
        </p>
      ) : null}

      <EntityDescription
        value={milestone.description ?? ""}
        onCommit={(description) => save({ description })}
      />
    </div>
  )
}

type MilestonePanelProps = {
  milestoneId: string
  focusName: boolean
  onClose: () => void
}

export function MilestonePanel({
  milestoneId,
  focusName,
  onClose,
}: MilestonePanelProps) {
  const { t } = useTranslation()
  const { data: milestones, isError, isPending } = useMilestones()
  const milestone = milestones?.find((item) => item.id === milestoneId)

  useEffect(() => {
    function handleKeyDown(event: globalThis.KeyboardEvent) {
      const ignored =
        event.target instanceof Element &&
        event.target.closest(IGNORED_ESCAPE_TARGETS)
      if (event.key === "Escape" && !event.defaultPrevented && !ignored) {
        onClose()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [onClose])

  useEffect(() => {
    if (!isPending && milestones && !milestone) {
      onClose()
    }
  }, [isPending, milestone, milestones, onClose])

  return (
    <aside aria-label={t("tasks.milestone")} className={PANEL_ASIDE_CLASS}>
      {milestone ? (
        <MilestoneFields
          key={milestone.id}
          milestone={milestone}
          focusName={focusName}
          onClose={onClose}
        />
      ) : (
        <div className="flex flex-col gap-4 p-4">
          <Button
            variant="ghost"
            size="icon"
            className="self-end"
            aria-label={t("common.close")}
            onClick={onClose}
          >
            <XIcon />
          </Button>
          {isError ? (
            <Alert variant="destructive">
              <AlertDescription>{t("common.error")}</AlertDescription>
            </Alert>
          ) : (
            <>
              <Skeleton className="h-8 w-3/4" />
              <Skeleton className="h-32 w-full" />
              <Skeleton className="h-72 w-full" />
            </>
          )}
        </div>
      )}
    </aside>
  )
}
