import { useTranslation } from "react-i18next"

import { useCategoryColor } from "@/budget/category-color"
import { EntityPicker } from "@/budget/entity-picker"
import {
  useCategories,
  useCreateCategory,
  useDeleteCategory,
  useUpdateCategory,
  type CategoryType,
} from "@/budget/use-budget"
import { CATEGORY_PALETTE, nextPaletteColor } from "@/lib/category-colors"

type CategoryPickerProps = {
  value: string | null
  variant?: "outline" | "ghost"
  size?: "default" | "xs"
  invalid?: boolean
  onChange: (id: string | null) => void
}

export function CategoryPicker({ value, variant, size, invalid, onChange }: CategoryPickerProps) {
  const { t } = useTranslation()
  const categories = useCategories()
  const categoryColor = useCategoryColor()
  const create = useCreateCategory()
  const update = useUpdateCategory()
  const remove = useDeleteCategory()

  const types = [
    { value: "expense", label: t("budget.type.expense"), marker: "−" },
    { value: "income", label: t("budget.type.income"), marker: "+" },
  ]
  const list = categories.data ?? []
  const items = list.map((category) => ({
    id: category.id!,
    name: category.name!,
    description: category.description,
    type: category.type,
  }))

  return (
    <EntityPicker
      items={items}
      types={types}
      value={value}
      variant={variant}
      size={size}
      invalid={invalid}
      colorOf={categoryColor}
      colorLabel={t("budget.categoryColor")}
      aria-label={t("budget.category")}
      placeholder={t("budget.category")}
      onChange={onChange}
      onCreate={async (name, type) => {
        const created = await create.mutateAsync({
          name,
          type: type as CategoryType,
          description: "",
          color: nextPaletteColor(list.length),
        })
        return { id: created.id!, name: created.name!, type: created.type }
      }}
      onUpdate={async (id, fields) => {
        await update.mutateAsync({
          id,
          name: fields.name,
          description: fields.description,
          type: fields.type as CategoryType,
          color: fields.color ?? CATEGORY_PALETTE[0],
        })
      }}
      onDelete={async (id) => {
        await remove.mutateAsync(id)
      }}
    />
  )
}
