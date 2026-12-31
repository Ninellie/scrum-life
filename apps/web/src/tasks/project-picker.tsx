import { useState, type FormEvent } from "react"
import { CheckIcon, XIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { EntityPicker, type PickerEditorProps } from "@/budget/entity-picker"
import { ColorPicker } from "@/components/color-picker"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { CATEGORY_PALETTE, nextPaletteColor } from "@/lib/category-colors"
import { StatCategoryPicker } from "@/stats/stat-category-picker"
import { projectColor } from "@/tasks/task-utils"
import {
  useCreateProject,
  useDeleteProject,
  useProjects,
  useUpdateProject,
  type Project,
} from "@/tasks/use-tasks"

function ProjectEditor({
  project,
  isPending,
  run,
  close,
}: PickerEditorProps & { project: Project }) {
  const { t } = useTranslation()
  const update = useUpdateProject()
  const [name, setName] = useState(project.name ?? "")
  const [color, setColor] = useState(project.color ?? CATEGORY_PALETTE[0])
  const [categoryId, setCategoryId] = useState(project.categoryId ?? null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    event.stopPropagation()

    const saved = await run(async () => {
      await update.mutateAsync({
        id: project.id!,
        name: name.trim(),
        color,
        description: project.description ?? null,
        categoryId,
      })
    })
    if (saved) {
      close()
    }
  }

  return (
    <form
      onSubmit={(event) => void handleSubmit(event)}
      onKeyDown={(event) => event.stopPropagation()}
      className="flex flex-col gap-2 rounded-xl bg-muted p-2"
    >
      <Input
        autoFocus
        maxLength={64}
        value={name}
        placeholder={t("tasks.projectName")}
        aria-label={t("tasks.projectName")}
        onChange={(event) => setName(event.target.value)}
      />
      <ColorPicker
        value={color}
        label={t("tasks.projectColor")}
        disabled={isPending}
        onChange={setColor}
      />
      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-muted-foreground">
          {t("tasks.projectCategory")}
        </span>
        <StatCategoryPicker value={categoryId} onChange={setCategoryId} />
      </div>
      <div className="flex justify-end gap-1">
        <Button
          type="submit"
          size="icon-sm"
          aria-label={t("common.save")}
          disabled={isPending || !name.trim()}
        >
          {isPending ? <Spinner /> : <CheckIcon />}
        </Button>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          aria-label={t("common.cancel")}
          disabled={isPending}
          onClick={close}
        >
          <XIcon />
        </Button>
      </div>
    </form>
  )
}

type ProjectPickerProps = {
  value: string | null
  variant?: "outline" | "ghost"
  size?: "default" | "xs"
  onChange: (id: string) => void
}

/** Picks a project; projects are created, edited and deleted in the same list. */
export function ProjectPicker({ value, variant, size, onChange }: ProjectPickerProps) {
  const { t } = useTranslation()
  const { data: projects = [] } = useProjects()
  const create = useCreateProject()
  const remove = useDeleteProject()
  const byId = new Map(projects.map((project) => [project.id!, project]))

  return (
    <EntityPicker
      items={projects.map((project) => ({ id: project.id!, name: project.name! }))}
      value={value}
      variant={variant}
      size={size}
      placeholder={t("tasks.project")}
      aria-label={t("tasks.project")}
      colorOf={(id) => projectColor(byId.get(id))}
      deleteLabelOf={(id) => {
        const count = byId.get(id)?.usageCount ?? 0
        return count > 0 ? t("tasks.deleteProject", { count }) : t("common.delete")
      }}
      onChange={(id) => {
        if (id) {
          onChange(id)
        }
      }}
      renderEditor={(props) => {
        const project = byId.get(props.item.id)
        return project ? <ProjectEditor key={project.id} project={project} {...props} /> : null
      }}
      onCreate={async (name) => {
        const created = await create.mutateAsync({
          name,
          color: nextPaletteColor(projects.length),
          description: null,
          categoryId: null,
        })
        return { id: created.id!, name: created.name! }
      }}
      onUpdate={async () => undefined}
      onDelete={async (id) => {
        await remove.mutateAsync(id)
      }}
    />
  )
}
