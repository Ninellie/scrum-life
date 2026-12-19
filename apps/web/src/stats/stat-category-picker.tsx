import { useState, type FormEvent } from "react"
import { CheckIcon, XIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { EntityPicker, type PickerEditorProps } from "@/budget/entity-picker"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import {
  formatMultiplier,
  nextPaletteColor,
  NEUTRAL_COLOR,
  STAT_PALETTE,
} from "@/stats/stat-colors"
import {
  useCreateStatCategory,
  useDeleteStatCategory,
  useStatCategories,
  useUpdateStatCategory,
  type StatCategory,
} from "@/stats/use-stats"
import { cn } from "@/lib/utils"

const MIN_MULTIPLIER = -100
const MAX_MULTIPLIER = 100

function parseMultiplier(text: string) {
  const value = Number(text.replace(",", "."))
  if (
    !text.trim() ||
    Number.isNaN(value) ||
    value < MIN_MULTIPLIER ||
    value > MAX_MULTIPLIER ||
    Math.round(value * 100) / 100 !== value
  ) {
    return null
  }

  return value
}

function formatMultiplierInput(multiplier: number, language: string) {
  return new Intl.NumberFormat(language, {
    maximumFractionDigits: 2,
    useGrouping: false,
  }).format(multiplier)
}

type CategoryEditorProps = PickerEditorProps & { category: StatCategory }

function CategoryEditor({ category, isPending, run, close }: CategoryEditorProps) {
  const { i18n, t } = useTranslation()
  const update = useUpdateStatCategory()
  const originalMultiplier = category.multiplier ?? 1
  const usageCount = category.usageCount ?? 0

  const [name, setName] = useState(category.name ?? "")
  const [color, setColor] = useState(category.color ?? STAT_PALETTE[0])
  const [multiplierText, setMultiplierText] = useState(() =>
    formatMultiplierInput(originalMultiplier, i18n.language)
  )
  const [localError, setLocalError] = useState<string | null>(null)
  const [pendingMultiplier, setPendingMultiplier] = useState<number | null>(null)

  function save(multiplier: number) {
    return update.mutateAsync({
      id: category.id!,
      name: name.trim(),
      color,
      multiplier,
    })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    event.stopPropagation()
    setLocalError(null)

    if (!name.trim()) {
      setLocalError(t("stats.category.nameRequired"))
      return
    }

    const multiplier = parseMultiplier(multiplierText)
    if (multiplier === null) {
      setLocalError(t("stats.category.invalidMultiplier"))
      return
    }

    if (multiplier === originalMultiplier || usageCount === 0) {
      if (await run(async () => void (await save(multiplier)))) {
        close()
      }
      return
    }

    // Name and color are saved right away; the new multiplier waits for confirmation.
    if (name.trim() !== category.name || color !== category.color) {
      if (!(await run(async () => void (await save(originalMultiplier))))) {
        return
      }
    }

    setPendingMultiplier(multiplier)
  }

  async function confirmMultiplier() {
    if (
      pendingMultiplier !== null &&
      (await run(async () => void (await save(pendingMultiplier))))
    ) {
      close()
    }
  }

  function cancelMultiplier() {
    setPendingMultiplier(null)
    setMultiplierText(formatMultiplierInput(originalMultiplier, i18n.language))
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
        placeholder={t("budget.picker.name")}
        aria-label={t("budget.picker.name")}
        disabled={pendingMultiplier !== null}
        onChange={(event) => setName(event.target.value)}
      />
      <div
        className="flex flex-wrap gap-1.5"
        role="radiogroup"
        aria-label={t("stats.category.color")}
      >
        {STAT_PALETTE.map((swatch) => (
          <button
            key={swatch}
            type="button"
            role="radio"
            aria-checked={color === swatch}
            aria-label={swatch}
            disabled={pendingMultiplier !== null}
            className={cn(
              "flex size-6 items-center justify-center rounded-full ring-offset-2 ring-offset-muted outline-none focus-visible:ring-2 focus-visible:ring-ring",
              color === swatch && "ring-2 ring-foreground"
            )}
            style={{ backgroundColor: swatch }}
            onClick={() => setColor(swatch)}
          >
            {color === swatch ? <CheckIcon className="size-3 text-black/70" /> : null}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <label htmlFor="stat-category-multiplier" className="text-sm text-muted-foreground">
          {t("stats.category.multiplier")}
        </label>
        <Input
          id="stat-category-multiplier"
          inputMode="decimal"
          className="w-24 tabular-nums"
          value={multiplierText}
          disabled={pendingMultiplier !== null}
          aria-invalid={localError === t("stats.category.invalidMultiplier")}
          onChange={(event) => setMultiplierText(event.target.value)}
        />
      </div>
      {localError ? <p className="text-sm text-destructive">{localError}</p> : null}
      {pendingMultiplier !== null ? (
        <div className="flex flex-col gap-2 rounded-lg bg-background p-2">
          <p className="text-sm">
            {t("stats.category.confirmMultiplier", {
              from: formatMultiplier(originalMultiplier, i18n.language),
              to: formatMultiplier(pendingMultiplier, i18n.language),
              count: usageCount,
            })}
          </p>
          <div className="flex justify-end gap-1">
            <Button
              type="button"
              size="xs"
              disabled={isPending}
              onClick={() => void confirmMultiplier()}
            >
              {isPending ? <Spinner /> : null}
              {t("stats.category.recalculate")}
            </Button>
            <Button
              type="button"
              size="xs"
              variant="ghost"
              disabled={isPending}
              onClick={cancelMultiplier}
            >
              {t("common.cancel")}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex justify-end gap-1">
          <Button type="submit" size="icon-sm" aria-label={t("common.save")} disabled={isPending}>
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
      )}
    </form>
  )
}

type StatCategoryPickerProps = {
  value: string | null
  variant?: "outline" | "ghost"
  size?: "default" | "xs"
  invalid?: boolean
  onChange: (id: string | null) => void
}

export function StatCategoryPicker({
  value,
  variant,
  size,
  invalid,
  onChange,
}: StatCategoryPickerProps) {
  const { i18n, t } = useTranslation()
  const categories = useStatCategories()
  const create = useCreateStatCategory()
  const remove = useDeleteStatCategory()

  const list = categories.data ?? []
  const byId = new Map(list.map((category) => [category.id!, category]))
  const items = list.map((category) => ({
    id: category.id!,
    name: category.name!,
    marker: formatMultiplier(category.multiplier ?? 1, i18n.language),
  }))

  return (
    <EntityPicker
      items={items}
      value={value}
      variant={variant}
      size={size}
      invalid={invalid}
      colorOf={(id) => byId.get(id)?.color ?? NEUTRAL_COLOR}
      clearLabel={t("stats.category.none")}
      aria-label={t("stats.category.label")}
      placeholder={t("stats.category.none")}
      onChange={onChange}
      renderEditor={(props) => {
        const category = byId.get(props.item.id)
        return category ? <CategoryEditor key={category.id} category={category} {...props} /> : null
      }}
      onCreate={async (name) => {
        const created = await create.mutateAsync({
          name,
          color: nextPaletteColor(list.length),
          multiplier: 1,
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
