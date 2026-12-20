import { useTranslation } from "react-i18next"

import {
  downloadTransactionsCsv,
  useDeleteAllTransactions,
  useTransactionsCount,
} from "@/budget/use-budget"
import { DeleteAllDialog, DeleteAllForm } from "@/components/delete-all-dialog"

export const DELETE_ALL_PHRASE = "delete all my transactions"

function DeleteAllBody({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const count = useTransactionsCount()
  const remove = useDeleteAllTransactions()

  return (
    <DeleteAllForm
      phrase={DELETE_ALL_PHRASE}
      labels={{
        title: t("budget.deleteAll.title"),
        total: t("budget.deleteAll.total", { count: count.data ?? 0 }),
        warning: t("budget.deleteAll.warning"),
        download: t("budget.deleteAll.download"),
        prompt: t("budget.deleteAll.prompt", { phrase: DELETE_ALL_PHRASE }),
        submit: t("budget.deleteAll.submit"),
        close: t("budget.deleteAll.close"),
        done: (deleted) => t("budget.deleteAll.done", { count: deleted }),
      }}
      onClose={onClose}
      onDownload={() => downloadTransactionsCsv("all")}
      onDelete={async (confirmation) => (await remove.mutateAsync(confirmation)).deleted ?? 0}
    />
  )
}

type DeleteAllTransactionsDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function DeleteAllTransactionsDialog({
  open,
  onOpenChange,
}: DeleteAllTransactionsDialogProps) {
  return (
    <DeleteAllDialog open={open} onOpenChange={onOpenChange}>
      <DeleteAllBody onClose={() => onOpenChange(false)} />
    </DeleteAllDialog>
  )
}
