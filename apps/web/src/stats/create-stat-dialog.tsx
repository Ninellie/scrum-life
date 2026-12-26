import { useState, type FormEvent } from "react"
import { PlusIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { todayLocal } from "@/budget/budget-utils"
import { collectMessages, fieldInvalid } from "@/budget/error-messages"
import { DatePicker } from "@/components/date-picker"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { useStatFormat } from "@/stats/stat-format"
import { StatCategoryPicker } from "@/stats/stat-category-picker"
import {
  addMinutes,
  DEFAULT_DURATION_MINUTES,
  durationBetween,
  formatMinutes,
  isNextDay,
  joinLocal,
  snapToStep,
  timePart,
} from "@/stats/stat-time"
import { TimeInput } from "@/stats/time-input"
import { useCreateStat, type Stat } from "@/stats/use-stats"

const NAME_INPUT_ID = "create-stat-name"
const TIME_FIELD_CLASS = "h-9 rounded-lg bg-input/50 px-3 text-base md:text-sm"

function currentStartTime() {
  const now = new Date()
  return formatMinutes(snapToStep(now.getHours() * 60 + now.getMinutes(), "floor"))
}

type CreateFormProps = {
  defaultDate?: string
  onDone: (created: Stat) => void
}

function CreateForm({ defaultDate, onDone }: CreateFormProps) {
  const { t } = useTranslation()
  const format = useStatFormat()
  const create = useCreateStat()

  const [name, setName] = useState("")
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [date, setDate] = useState(() => defaultDate ?? todayLocal())
  const [startTime, setStartTime] = useState(currentStartTime)
  const [duration, setDuration] = useState(DEFAULT_DURATION_MINUTES)
  const [description, setDescription] = useState("")

  const messages = collectMessages(create.error)
  const startAt = joinLocal(date, startTime)
  const endTime = timePart(addMinutes(startAt, duration))

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    try {
      const created = await create.mutateAsync({
        name: name.trim() || null,
        description: description.trim() || null,
        categoryId,
        startAt,
        durationMinutes: duration,
      })
      onDone(created)
    } catch {
      // The error is shown in the form.
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)}>
      <FieldGroup className="gap-4">
        <Field>
          <FieldLabel htmlFor={NAME_INPUT_ID}>{t("stats.name")}</FieldLabel>
          <Input
            id={NAME_INPUT_ID}
            maxLength={64}
            autoComplete="off"
            aria-invalid={fieldInvalid(create.error, "name")}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel>{t("stats.category.label")}</FieldLabel>
          <StatCategoryPicker
            value={categoryId}
            invalid={fieldInvalid(create.error, "categoryId")}
            onChange={setCategoryId}
          />
        </Field>
        <Field>
          <FieldLabel>{t("stats.date")}</FieldLabel>
          <DatePicker
            aria-label={t("stats.date")}
            value={date}
            invalid={fieldInvalid(create.error, "startAt")}
            onChange={setDate}
          />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field>
            <FieldLabel>{t("stats.start")}</FieldLabel>
            <TimeInput
              aria-label={t("stats.start")}
              className={TIME_FIELD_CLASS}
              value={startTime}
              onCommit={setStartTime}
            />
          </Field>
          <Field>
            <FieldLabel>
              {t("stats.end")}
              {isNextDay(startAt, duration) ? (
                <span className="ml-1 font-normal text-muted-foreground">{t("stats.nextDay")}</span>
              ) : null}
            </FieldLabel>
            <TimeInput
              aria-label={t("stats.end")}
              className={TIME_FIELD_CLASS}
              value={endTime}
              onCommit={(time) => setDuration(durationBetween(startTime, time))}
            />
          </Field>
        </div>
        <p className="-mt-2 text-sm text-muted-foreground">
          {t("stats.duration.label")}: {format.duration(duration)}
        </p>
        <Field>
          <FieldLabel htmlFor="create-stat-description">{t("stats.description")}</FieldLabel>
          <Textarea
            id="create-stat-description"
            maxLength={500}
            rows={3}
            aria-invalid={fieldInvalid(create.error, "description")}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </Field>
        {messages.length > 0 ? (
          <Alert variant="destructive">
            <AlertDescription>{messages.join(" ")}</AlertDescription>
          </Alert>
        ) : null}
        <Button type="submit" disabled={create.isPending}>
          {create.isPending ? <Spinner data-icon="inline-start" /> : null}
          {t("budget.add")}
        </Button>
      </FieldGroup>
    </form>
  )
}

type CreateStatDialogProps = {
  /** Shows a text button instead of the icon button. */
  labeled?: boolean
  compact?: boolean
  defaultDate?: string
  onCreated?: (created: Stat) => void
}

export function CreateStatDialog({ labeled, compact = false, defaultDate, onCreated }: CreateStatDialogProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {labeled ? (
          <Button size="sm">
            <PlusIcon data-icon="inline-start" />
            {t("stats.create.button")}
          </Button>
        ) : (
          <Button
            size="icon"
            aria-label={t("stats.create.button")}
            title={t("stats.create.button")}
            className={
              compact
                ? "size-[30px] bg-chart-2 text-[oklch(0.25_0.05_230)] hover:bg-chart-2/80"
                : "bg-chart-2 text-[oklch(0.25_0.05_230)] hover:bg-chart-2/80"
            }
          >
            <PlusIcon />
          </Button>
        )}
      </DialogTrigger>
      <DialogContent
        className="sm:max-w-md"
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          document.getElementById(NAME_INPUT_ID)?.focus()
        }}
      >
        <DialogHeader>
          <DialogTitle>{t("stats.create.title")}</DialogTitle>
        </DialogHeader>
        <CreateForm
          defaultDate={defaultDate}
          onDone={(created) => {
            setOpen(false)
            onCreated?.(created)
          }}
        />
      </DialogContent>
    </Dialog>
  )
}
