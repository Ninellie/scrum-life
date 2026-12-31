import { useEffect } from "react"
import { XIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { ColorPicker } from "@/components/color-picker"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { CATEGORY_PALETTE } from "@/lib/category-colors"
import {
  EntityDescription,
  EntityNameField,
  IGNORED_ESCAPE_TARGETS,
  PANEL_ASIDE_CLASS,
  Property,
} from "@/projects/entity-fields"
import { InlineDelete } from "@/sprints/inline-delete"
import { StatCategoryPicker } from "@/stats/stat-category-picker"
import {
  useDeleteProject,
  useProjects,
  useUpdateProject,
  type Project,
} from "@/tasks/use-tasks"

function ProjectFields({
  project,
  focusName,
  onClose,
}: {
  project: Project
  focusName: boolean
  onClose: () => void
}) {
  const { t } = useTranslation()
  const update = useUpdateProject()
  const remove = useDeleteProject()
  const usageCount = project.usageCount ?? 0

  function save(patch: Partial<Project>) {
    update.mutate(
      {
        id: project.id!,
        name: patch.name ?? project.name ?? "",
        color: patch.color ?? project.color ?? CATEGORY_PALETTE[0],
        description:
          patch.description === undefined
            ? (project.description ?? null)
            : patch.description,
        categoryId:
          patch.categoryId === undefined
            ? (project.categoryId ?? null)
            : patch.categoryId,
      },
      { onError: (error) => toast.error(error.message) }
    )
  }

  return (
    <div className="flex min-h-full flex-col gap-4 p-4">
      <div className="flex items-center gap-2">
        <span
          className="size-4 shrink-0 rounded-full"
          style={{ backgroundColor: project.color ?? CATEGORY_PALETTE[0] }}
        />
        <span className="flex-1 text-sm text-muted-foreground">
          {t("tasks.project")}
        </span>
        <InlineDelete
          isPending={remove.isPending}
          onConfirm={() => {
            remove.mutate(project.id!, {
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
        value={project.name ?? ""}
        autoFocus={focusName}
        placeholder={t("tasks.projectName")}
        ariaLabel={t("tasks.projectName")}
        maxLength={64}
        onCommit={(name) => {
          if (name) {
            save({ name })
          }
        }}
      />

      <div className="grid grid-cols-2 gap-3">
        <Property label={t("tasks.projectColor")}>
          <ColorPicker
            value={project.color ?? CATEGORY_PALETTE[0]}
            label={t("tasks.projectColor")}
            disabled={update.isPending}
            onChange={(color) => save({ color })}
          />
        </Property>
        <Property label={t("tasks.projectCategory")}>
          <StatCategoryPicker
            value={project.categoryId ?? null}
            onChange={(categoryId) => save({ categoryId })}
          />
        </Property>
      </div>

      {usageCount > 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("projects.taskCount", { count: usageCount })}
        </p>
      ) : null}

      <EntityDescription
        value={project.description ?? ""}
        onCommit={(description) => save({ description })}
      />
    </div>
  )
}

type ProjectPanelProps = {
  projectId: string
  focusName: boolean
  onClose: () => void
}

export function ProjectPanel({
  projectId,
  focusName,
  onClose,
}: ProjectPanelProps) {
  const { t } = useTranslation()
  const { data: projects, isError, isPending } = useProjects()
  const project = projects?.find((item) => item.id === projectId)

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
    if (!isPending && projects && !project) {
      onClose()
    }
  }, [isPending, onClose, project, projects])

  return (
    <aside aria-label={t("tasks.project")} className={PANEL_ASIDE_CLASS}>
      {project ? (
        <ProjectFields
          key={project.id}
          project={project}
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
