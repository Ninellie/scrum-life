import { useTranslation } from "react-i18next"

import { EntityPicker } from "@/budget/entity-picker"
import {
  useCreateMilestone,
  useDeleteMilestone,
  useMilestones,
  useUpdateMilestone,
} from "@/tasks/use-tasks"

type MilestonePickerProps = {
  projectId: string
  value: string | null
  variant?: "outline" | "ghost"
  size?: "default" | "xs"
  onChange: (id: string | null) => void
}

export function MilestonePicker({
  projectId,
  value,
  variant,
  size,
  onChange,
}: MilestonePickerProps) {
  const { t } = useTranslation()
  const { data: milestones = [] } = useMilestones()
  const create = useCreateMilestone()
  const update = useUpdateMilestone()
  const remove = useDeleteMilestone()

  const items = milestones
    .filter((milestone) => milestone.projectId === projectId)
    .map((milestone) => ({
      id: milestone.id!,
      name: milestone.name || t("tasks.untitledMilestone"),
      description: milestone.description,
    }))

  return (
    <EntityPicker
      items={items}
      value={value}
      variant={variant}
      size={size}
      placeholder={t("tasks.noMilestone")}
      clearLabel={t("tasks.noMilestone")}
      aria-label={t("tasks.milestone")}
      onChange={onChange}
      onCreate={async (name) => {
        const created = await create.mutateAsync({ projectId, name })
        return { id: created.id!, name }
      }}
      onUpdate={async (id, fields) => {
        await update.mutateAsync({
          id,
          projectId,
          name: fields.name,
          description: fields.description || null,
        })
      }}
      onDelete={async (id) => {
        await remove.mutateAsync(id)
      }}
    />
  )
}
