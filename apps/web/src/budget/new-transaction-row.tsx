import { useState, type KeyboardEvent } from "react"
import { PlusIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { CategoryPicker } from "@/budget/category-picker"
import { CellInput } from "@/budget/cell-input"
import { collectMessages, fieldInvalid } from "@/budget/error-messages"
import { PlacePicker } from "@/budget/place-picker"
import { RowError } from "@/budget/row-error"
import { useCreateTransaction } from "@/budget/use-budget"
import { DatePicker } from "@/components/date-picker"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { TableCell, TableRow } from "@/components/ui/table"

const CELL = "sticky top-7 z-10 border-b bg-card p-0.5"

export function NewTransactionRow({ defaultDate }: { defaultDate: string }) {
  const { t } = useTranslation()
  const create = useCreateTransaction()

  const [date, setDate] = useState(defaultDate)
  const [name, setName] = useState("")
  const [amount, setAmount] = useState("")
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [placeId, setPlaceId] = useState<string | null>(null)
  const [note, setNote] = useState("")
  const [localError, setLocalError] = useState<string | null>(null)

  const messages = collectMessages(create.error, localError)

  async function submit() {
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
      await create.mutateAsync({ date, name, amount: value, categoryId, placeId, note })
      setName("")
      setAmount("")
      setNote("")
    } catch {
      // The error is shown in the row.
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      void submit()
    }
  }

  return (
    <TableRow className="h-9 hover:bg-transparent">
      <TableCell className={CELL}>
        <DatePicker
          compact
          size="xs"
          aria-label={t("budget.date")}
          value={date}
          invalid={fieldInvalid(create.error, "date")}
          onChange={setDate}
        />
      </TableCell>
      <TableCell className={CELL}>
        <CellInput
          maxLength={40}
          placeholder={t("budget.name")}
          aria-label={t("budget.name")}
          aria-invalid={fieldInvalid(create.error, "name")}
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={handleKeyDown}
        />
      </TableCell>
      <TableCell className={CELL}>
        <CategoryPicker
          size="xs"
          value={categoryId}
          invalid={fieldInvalid(create.error, "categoryId")}
          onChange={setCategoryId}
        />
      </TableCell>
      <TableCell className={CELL}>
        <PlacePicker
          size="xs"
          value={placeId}
          invalid={fieldInvalid(create.error, "placeId")}
          onChange={setPlaceId}
        />
      </TableCell>
      <TableCell className={CELL}>
        <CellInput
          inputMode="decimal"
          className="text-right tabular-nums"
          placeholder={t("budget.amount")}
          aria-label={t("budget.amount")}
          aria-invalid={Boolean(localError) || fieldInvalid(create.error, "amount")}
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          onKeyDown={handleKeyDown}
        />
      </TableCell>
      <TableCell className={CELL}>
        <CellInput
          maxLength={500}
          placeholder={t("budget.note")}
          aria-label={t("budget.note")}
          aria-invalid={fieldInvalid(create.error, "note")}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          onKeyDown={handleKeyDown}
        />
      </TableCell>
      <TableCell className={CELL}>
        <div className="flex items-center justify-end gap-0.5">
          <RowError messages={messages} />
          <Button
            size="icon-xs"
            aria-label={t("budget.add")}
            disabled={create.isPending}
            onClick={() => void submit()}
          >
            {create.isPending ? <Spinner /> : <PlusIcon />}
          </Button>
        </div>
      </TableCell>
    </TableRow>
  )
}
