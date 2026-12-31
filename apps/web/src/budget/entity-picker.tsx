import { useState, type FormEvent, type ReactNode } from "react"
import {
  CheckIcon,
  ChevronsUpDownIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react"
import { useTranslation } from "react-i18next"

import { ColorPicker } from "@/components/color-picker"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Spinner } from "@/components/ui/spinner"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { cn } from "@/lib/utils"

export type PickerType = { value: string; label: string; marker: string }

export type PickerItem = {
  id: string
  name: string
  description?: string | null
  type?: string
  /** Short label shown to the right of the name, e.g. a multiplier. */
  marker?: string
}

export type PickerFields = { name: string; description: string; type?: string; color?: string }

export type PickerEditorProps = {
  item: PickerItem
  isPending: boolean
  /** Runs the action with the picker's pending/error handling; resolves to false if it failed. */
  run: (action: () => Promise<void>) => Promise<boolean>
  close: () => void
}

type EntityPickerProps = {
  items: PickerItem[]
  value: string | null
  placeholder: string
  clearLabel?: string
  types?: PickerType[]
  variant?: "outline" | "ghost"
  size?: "default" | "xs"
  invalid?: boolean
  colorOf?: (id: string) => string
  /** Accessible label of the color swatches; when set, the built-in edit form lets the user pick a color. */
  colorLabel?: string
  /** Replaces the built-in edit form (name, description, type). */
  renderEditor?: (props: PickerEditorProps) => ReactNode
  onChange: (id: string | null) => void
  onCreate: (name: string, type?: string) => Promise<PickerItem>
  onUpdate: (id: string, fields: PickerFields) => Promise<void>
  onDelete: (id: string) => Promise<void>
  /** Label of the button that confirms the deletion, e.g. to warn about what else is deleted. */
  deleteLabelOf?: (id: string) => string
  "aria-label": string
}

type TypeToggleProps = {
  types: PickerType[]
  value: string | undefined
  disabled?: boolean
  onChange: (type: string) => void
}

function TypeToggle({ types, value, disabled, onChange }: TypeToggleProps) {
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      size="sm"
      value={value ?? ""}
      disabled={disabled}
      onValueChange={(next) => {
        if (next) {
          onChange(next)
        }
      }}
    >
      {types.map((type) => (
        <ToggleGroupItem key={type.value} value={type.value}>
          {type.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
type EditRowProps = {
  item: PickerItem
  types?: PickerType[]
  color?: string
  colorLabel?: string
  isPending: boolean
  onSave: (fields: PickerFields) => void
  onCancel: () => void
}

function EditRow({ item, types, color, colorLabel, isPending, onSave, onCancel }: EditRowProps) {
  const { t } = useTranslation()
  const [name, setName] = useState(item.name)
  const [description, setDescription] = useState(item.description ?? "")
  const [type, setType] = useState(item.type)
  const [selectedColor, setSelectedColor] = useState(color)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    event.stopPropagation()
    onSave({ name, description, type, color: selectedColor })
  }

  return (
    <form
      onSubmit={handleSubmit}
      onKeyDown={(event) => event.stopPropagation()}
      className="flex flex-col gap-2 rounded-xl bg-muted p-2"
    >
      <Input
        autoFocus
        value={name}
        placeholder={t("budget.picker.name")}
        aria-label={t("budget.picker.name")}
        onChange={(event) => setName(event.target.value)}
      />
      <Input
        value={description}
        placeholder={t("budget.picker.description")}
        aria-label={t("budget.picker.description")}
        onChange={(event) => setDescription(event.target.value)}
      />
      {types ? (
        <TypeToggle types={types} value={type} disabled={isPending} onChange={setType} />
      ) : null}
      {colorLabel && selectedColor ? (
        <ColorPicker
          value={selectedColor}
          label={colorLabel}
          disabled={isPending}
          onChange={setSelectedColor}
        />
      ) : null}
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
          onClick={onCancel}
        >
          <XIcon />
        </Button>
      </div>
    </form>
  )
}

export function EntityPicker({
  items,
  value,
  placeholder,
  clearLabel,
  types,
  variant = "outline",
  size = "default",
  invalid,
  colorOf,
  colorLabel,
  renderEditor,
  onChange,
  onCreate,
  onUpdate,
  onDelete,
  deleteLabelOf,
  "aria-label": ariaLabel,
}: EntityPickerProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [isPending, setIsPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const selected = items.find((item) => item.id === value)
  const editingItem = items.find((item) => item.id === editingId)
  const trimmed = search.trim()
  const canCreate =
    trimmed.length > 0 && !items.some((item) => item.name.toLowerCase() === trimmed.toLowerCase())

  function handleOpenChange(next: boolean) {
    setOpen(next)
    setSearch("")
    setEditingId(null)
    setConfirmingId(null)
    setError(null)
  }

  async function run(action: () => Promise<void>) {
    setIsPending(true)
    setError(null)
    try {
      await action()
      return true
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
      return false
    } finally {
      setIsPending(false)
    }
  }

  function select(id: string | null) {
    onChange(id)
    handleOpenChange(false)
  }

  function handleCreate(type?: string) {
    void run(async () => {
      const created = await onCreate(trimmed, type)
      select(created.id)
    })
  }

  function handleUpdate(id: string, fields: PickerFields) {
    void run(async () => {
      await onUpdate(id, fields)
      setEditingId(null)
    })
  }

  function handleDelete(id: string) {
    void run(async () => {
      await onDelete(id)
      setConfirmingId(null)
      if (id === value) {
        onChange(null)
      }
    })
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant={variant}
          size={size}
          role="combobox"
          aria-label={ariaLabel}
          aria-expanded={open}
          aria-invalid={invalid}
          className="w-full justify-between font-normal"
        >
          {selected && colorOf && variant === "ghost" ? (
            <span
              className="truncate rounded-md px-2 py-0.5 text-xs font-medium"
              style={{
                backgroundColor: `color-mix(in oklch, ${colorOf(selected.id)} 30%, transparent)`,
              }}
            >
              {selected.name}
            </span>
          ) : (
            <span
              className={cn(
                "flex min-w-0 items-center gap-2",
                !selected && "text-muted-foreground"
              )}
            >
              {selected && colorOf ? (
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: colorOf(selected.id) }}
                />
              ) : null}
              <span className="truncate">
                {selected?.name ?? (variant === "ghost" ? "—" : placeholder)}
              </span>
            </span>
          )}
          <ChevronsUpDownIcon
            className={cn(
              "text-muted-foreground",
              variant === "ghost" &&
                "group-hover/button:opacity-100 group-aria-expanded/button:opacity-100 [@media(hover:hover)]:opacity-0"
            )}
          />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 overflow-visible p-0" align="start">
        {editingItem ? (
          <div className="p-1">
            {renderEditor ? (
              renderEditor({
                item: editingItem,
                isPending,
                run,
                close: () => setEditingId(null),
              })
            ) : (
              <EditRow
                item={editingItem}
                types={types}
                color={colorLabel ? colorOf?.(editingItem.id) : undefined}
                colorLabel={colorLabel}
                isPending={isPending}
                onSave={(fields) => handleUpdate(editingItem.id, fields)}
                onCancel={() => setEditingId(null)}
              />
            )}
            {error ? <p className="px-3 pt-2 pb-2 text-sm text-destructive">{error}</p> : null}
          </div>
        ) : (
          <Command>
            <CommandInput
              value={search}
              placeholder={t("budget.picker.search")}
              onValueChange={setSearch}
            />
            <CommandList>
              <CommandGroup>
                {clearLabel && !search ? (
                  <CommandItem value="__clear__" onSelect={() => select(null)}>
                    <span className="text-muted-foreground">{clearLabel}</span>
                  </CommandItem>
                ) : null}

                {items.map((item) => (
                  <CommandItem
                    key={item.id}
                    value={`${item.name} ${item.id}`}
                    onSelect={() => select(item.id)}
                  >
                    <CheckIcon className={cn(item.id === value ? "opacity-100" : "opacity-0")} />
                    {colorOf ? (
                      <span
                        className="size-2 shrink-0 rounded-full"
                        style={{ backgroundColor: colorOf(item.id) }}
                      />
                    ) : null}
                    {types?.find((type) => type.value === item.type) ? (
                      <span
                        className={cn(
                          "w-3 text-center font-semibold",
                          item.type === "income" ? "text-positive" : "text-muted-foreground"
                        )}
                        title={types.find((type) => type.value === item.type)?.label}
                      >
                        {types.find((type) => type.value === item.type)?.marker}
                      </span>
                    ) : null}
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate">{item.name}</span>
                      {item.description ? (
                        <span className="truncate text-xs font-normal text-muted-foreground">
                          {item.description}
                        </span>
                      ) : null}
                    </div>
                    {item.marker ? (
                      <span className="shrink-0 text-xs font-medium text-muted-foreground tabular-nums">
                        {item.marker}
                      </span>
                    ) : null}
                    {confirmingId === item.id ? (
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          size="xs"
                          variant="destructive"
                          disabled={isPending}
                          onClick={(event) => {
                            event.stopPropagation()
                            handleDelete(item.id)
                          }}
                        >
                          {isPending ? <Spinner /> : null}
                          {deleteLabelOf?.(item.id) ?? t("common.delete")}
                        </Button>
                        <Button
                          type="button"
                          size="xs"
                          variant="ghost"
                          disabled={isPending}
                          onClick={(event) => {
                            event.stopPropagation()
                            setConfirmingId(null)
                          }}
                        >
                          {t("common.cancel")}
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center transition-opacity [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-data-selected/command-item:opacity-100">
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="ghost"
                          aria-label={t("common.edit")}
                          onClick={(event) => {
                            event.stopPropagation()
                            setError(null)
                            setEditingId(item.id)
                          }}
                        >
                          <PencilIcon />
                        </Button>
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="ghost"
                          aria-label={t("common.delete")}
                          onClick={(event) => {
                            event.stopPropagation()
                            setError(null)
                            setConfirmingId(item.id)
                          }}
                        >
                          <Trash2Icon />
                        </Button>
                      </div>
                    )}
                  </CommandItem>
                ))}

                {canCreate && types ? (
                  <div className="flex flex-col gap-2 rounded-lg px-3 py-2">
                    <span className="flex items-center gap-2 text-sm font-medium">
                      {isPending ? <Spinner /> : <PlusIcon />}
                      <span className="truncate">{t("budget.picker.create", { name: trimmed })}</span>
                    </span>
                    <div className="flex gap-1">
                      {types.map((type) => (
                        <Button
                          key={type.value}
                          type="button"
                          size="xs"
                          variant="outline"
                          disabled={isPending}
                          onClick={() => handleCreate(type.value)}
                        >
                          {type.label}
                        </Button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {canCreate && !types ? (
                  <CommandItem
                    forceMount
                    value={`__create__ ${trimmed}`}
                    disabled={isPending}
                    onSelect={() => handleCreate()}
                  >
                    {isPending ? <Spinner /> : <PlusIcon />}
                    <span className="truncate">{t("budget.picker.create", { name: trimmed })}</span>
                  </CommandItem>
                ) : null}
              </CommandGroup>

              {items.length === 0 && !canCreate ? (
                <p className="px-3 py-4 text-center text-sm text-muted-foreground">
                  {t("budget.picker.empty")}
                </p>
              ) : null}
            </CommandList>
            {error ? <p className="px-3 pb-3 text-sm text-destructive">{error}</p> : null}
          </Command>
        )}
      </PopoverContent>
    </Popover>
  )
}
