import { memo, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { CheckIcon, Trash2Icon, XIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { CategoryPicker } from "@/budget/category-picker"
import { CommitInput } from "@/budget/cell-input"
import { collectMessages, fieldInvalid } from "@/budget/error-messages"
import { PlacePicker } from "@/budget/place-picker"
import { RowError } from "@/budget/row-error"
import {
  restoreTransaction,
  useDeleteTransaction,
  useUpdateTransaction,
  type Transaction,
  type TransactionInput,
} from "@/budget/use-budget"
import { DatePicker } from "@/components/date-picker"
import { Button } from "@/components/ui/button"
import { TableCell, TableRow } from "@/components/ui/table"
import { UNDO_TOAST_MS } from "@/lib/undo-toast"
import { cn } from "@/lib/utils"

type TransactionRowProps = {
  transaction: Transaction
}

function TransactionRowView({ transaction }: TransactionRowProps) {
  const { i18n, t } = useTranslation()
  const update = useUpdateTransaction()
  const remove = useDeleteTransaction()
  const queryClient = useQueryClient()
  const [isConfirming, setIsConfirming] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)

  const isIncome = transaction.type === "income"
  const messages = [...collectMessages(update.error, localError), ...collectMessages(remove.error)]

  function save(patch: Partial<TransactionInput>) {
    setLocalError(null)
    return update.mutateAsync({
      id: transaction.id!,
      date: transaction.date!,
      name: transaction.name ?? "",
      amount: transaction.amount!,
      categoryId: transaction.categoryId!,
      placeId: transaction.placeId ?? null,
      note: transaction.note ?? "",
      ...patch,
    })
  }

  async function saveAmount(text: string) {
    const amount = Number(text.replace(",", "."))
    if (!text.trim() || Number.isNaN(amount)) {
      setLocalError(t("budget.invalidAmount"))
      throw new Error("invalid amount")
    }

    await save({ amount })
  }

  async function handleDelete() {
    const snapshot: TransactionInput = {
      date: transaction.date!,
      name: transaction.name ?? "",
      amount: transaction.amount!,
      categoryId: transaction.categoryId!,
      placeId: transaction.placeId ?? null,
      note: transaction.note ?? "",
    }

    try {
      await remove.mutateAsync(transaction.id!)
    } catch {
      return
    }

    toast(t("budget.toast.deleted"), {
      duration: UNDO_TOAST_MS,
      action: {
        label: t("budget.toast.undo"),
        onClick: () =>
          void restoreTransaction(queryClient, snapshot).catch((error: unknown) =>
            toast.error(error instanceof Error ? error.message : t("common.error")),
          ),
      },
    })
  }

  const amountText = new Intl.NumberFormat(i18n.language, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    useGrouping: false,
  }).format(transaction.amount!)

  return (
    <TableRow className="group/tr h-9">
      <TableCell className="p-0.5">
        <CommitInput
          inputMode="decimal"
          aria-label={t("budget.amount")}
          aria-invalid={Boolean(localError) || fieldInvalid(update.error, "amount")}
          className={cn("text-right font-medium tabular-nums", isIncome && "text-positive")}
          value={amountText}
          onCommit={saveAmount}
        />
      </TableCell>
      <TableCell className="p-0.5">
        <CommitInput
          maxLength={40}
          placeholder="—"
          aria-label={t("budget.name")}
          aria-invalid={fieldInvalid(update.error, "name")}
          value={transaction.name ?? ""}
          onCommit={(name) => save({ name })}
        />
      </TableCell>
      <TableCell className="p-0.5">
        <CategoryPicker
          variant="ghost"
          size="xs"
          value={transaction.categoryId!}
          invalid={fieldInvalid(update.error, "categoryId")}
          onChange={(categoryId) => {
            if (categoryId) {
              void save({ categoryId }).catch(() => undefined)
            }
          }}
        />
      </TableCell>
      <TableCell className="p-0.5">
        <PlacePicker
          variant="ghost"
          size="xs"
          value={transaction.placeId ?? null}
          invalid={fieldInvalid(update.error, "placeId")}
          onChange={(placeId) => void save({ placeId }).catch(() => undefined)}
        />
      </TableCell>
      <TableCell className="p-0.5">
        <DatePicker
          hideIcon
          variant="ghost"
          size="xs"
          aria-label={t("budget.date")}
          value={transaction.date!}
          invalid={fieldInvalid(update.error, "date")}
          onChange={(date) => void save({ date }).catch(() => undefined)}
        />
      </TableCell>
      <TableCell className="p-0.5">
        <CommitInput
          maxLength={500}
          placeholder="—"
          aria-label={t("budget.note")}
          aria-invalid={fieldInvalid(update.error, "note")}
          value={transaction.note ?? ""}
          onCommit={(note) => save({ note })}
        />
      </TableCell>
      <TableCell className="p-0.5">
        <div className="flex items-center justify-end gap-0.5">
          <RowError messages={messages} />
          {isConfirming ? (
            <>
              <Button
                variant="destructive"
                size="icon-xs"
                aria-label={t("common.delete")}
                disabled={remove.isPending}
                onClick={() => void handleDelete()}
              >
                <CheckIcon />
              </Button>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={t("common.cancel")}
                onClick={() => setIsConfirming(false)}
              >
                <XIcon />
              </Button>
            </>
          ) : (
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={t("common.delete")}
              className="transition-opacity focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 group-hover/tr:opacity-100"
              onClick={() => setIsConfirming(true)}
            >
              <Trash2Icon />
            </Button>
          )}
        </div>
      </TableCell>
    </TableRow>
  )
}

export const TransactionRow = memo(TransactionRowView)
