import { useTranslation } from "react-i18next"

import { EntityPicker } from "@/budget/entity-picker"
import {
  useCreatePlace,
  useDeletePlace,
  usePlaces,
  useUpdatePlace,
} from "@/budget/use-budget"

type PlacePickerProps = {
  value: string | null
  variant?: "outline" | "ghost"
  size?: "default" | "xs"
  invalid?: boolean
  onChange: (id: string | null) => void
}

export function PlacePicker({ value, variant, size, invalid, onChange }: PlacePickerProps) {
  const { t } = useTranslation()
  const places = usePlaces()
  const create = useCreatePlace()
  const update = useUpdatePlace()
  const remove = useDeletePlace()

  const items = (places.data ?? []).map((place) => ({
    id: place.id!,
    name: place.name!,
    description: place.description,
  }))

  return (
    <EntityPicker
      items={items}
      value={value}
      variant={variant}
      size={size}
      invalid={invalid}
      aria-label={t("budget.place")}
      placeholder={t("budget.place")}
      clearLabel={t("budget.picker.noPlace")}
      onChange={onChange}
      onCreate={async (name) => {
        const created = await create.mutateAsync({ name, description: "" })
        return { id: created.id!, name: created.name! }
      }}
      onUpdate={async (id, fields) => {
        await update.mutateAsync({ id, ...fields })
      }}
      onDelete={async (id) => {
        await remove.mutateAsync(id)
      }}
    />
  )
}
