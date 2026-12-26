import { useState, type FormEvent } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { PlusIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { todayLocal } from "@/budget/budget-utils"
import { CategoryPicker } from "@/budget/category-picker"
import { collectMessages, fieldInvalid } from "@/budget/error-messages"
import { PlacePicker } from "@/budget/place-picker"
import { removeTransaction, useCreateTransaction } from "@/budget/use-budget"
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
import { UNDO_TOAST_MS } from "@/lib/undo-toast"

const NAME_INPUT_ID = "create-transaction-name"

function CreateForm({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation()
  const create = useCreateTransaction()
  const queryClient = useQueryClient()

  const [name, setName] = useState("")
  const [amount, setAmount] = useState("")
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [placeId, setPlaceId] = useState<string | null>(null)
  const [date, setDate] = useState(todayLocal)
  const [note, setNote] = useState("")
  const [localError, setLocalError] = useState<string | null>(null)

  const messages = collectMessages(create.error, localError)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLocalError(null)

    const value = Number(amount.replace(",", "."))
    if (!amount.trim() || Number.isNaN(value)) {
      setLocalError(t("budget.invalidAmount"))
      return
    }

    if (!categoryId) {
      setLocalError(t("budget.categoryRequired"))
      return
    }

    try {
      const created = await create.mutateAsync({
        date,
        name,
        amount: value,
        categoryId,
        placeId,
        note,
      })
      onDone()
      toast(t("budget.toast.created"), {
        duration: UNDO_TOAST_MS,
        action: {
          label: t("budget.toast.undo"),
          onClick: () =>
            void removeTransaction(queryClient, created.id!).catch((error: unknown) =>
              toast.error(error instanceof Error ? error.message : t("common.error")),
            ),
        },
      })
    } catch {
      // The error is shown in the form.
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <FieldGroup className="gap-4">
        <Field>
          <FieldLabel htmlFor={NAME_INPUT_ID}>{t("budget.name")}</FieldLabel>
          <Input
            id={NAME_INPUT_ID}
            maxLength={40}
            autoComplete="off"
            aria-invalid={fieldInvalid(create.error, "name")}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="create-transaction-amount">{t("budget.amount")}</FieldLabel>
          <Input
            id="create-transaction-amount"
            inputMode="decimal"
            autoComplete="off"
            className="tabular-nums"
            aria-invalid={
              localError === t("budget.invalidAmount") || fieldInvalid(create.error, "amount")
            }
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel>{t("budget.category")}</FieldLabel>
          <CategoryPicker
            value={categoryId}
            invalid={fieldInvalid(create.error, "categoryId")}
            onChange={setCategoryId}
          />
        </Field>
        <Field>
          <FieldLabel>{t("budget.place")}</FieldLabel>
          <PlacePicker
            value={placeId}
            invalid={fieldInvalid(create.error, "placeId")}
            onChange={setPlaceId}
          />
        </Field>
        <Field>
          <FieldLabel>{t("budget.date")}</FieldLabel>
          <DatePicker
            aria-label={t("budget.date")}
            value={date}
            invalid={fieldInvalid(create.error, "date")}
            onChange={setDate}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="create-transaction-note">{t("budget.note")}</FieldLabel>
          <Input
            id="create-transaction-note"
            maxLength={500}
            autoComplete="off"
            aria-invalid={fieldInvalid(create.error, "note")}
            value={note}
            onChange={(event) => setNote(event.target.value)}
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

export function CreateTransactionDialog() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          size="icon"
          aria-label={t("budget.add")}
          className="size-[30px] bg-chart-2 text-[oklch(0.25_0.05_230)] hover:bg-chart-2/80"
        >
          <PlusIcon />
        </Button>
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
          <DialogTitle>{t("budget.create.title")}</DialogTitle>
        </DialogHeader>
        <CreateForm onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}
