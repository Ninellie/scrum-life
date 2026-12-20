import { useTranslation } from "react-i18next"

import { DeleteAllDialog, DeleteAllForm } from "@/components/delete-all-dialog"
import { downloadStatsCsv, useDeleteAllStats, useStatsCount } from "@/stats/use-stats"

export const DELETE_ALL_PHRASE = "delete all my stats"

type DeleteAllBodyProps = {
  onClose: () => void
  onDeleted?: () => void
}

function DeleteAllBody({ onClose, onDeleted }: DeleteAllBodyProps) {
  const { t } = useTranslation()
  const count = useStatsCount()
  const remove = useDeleteAllStats()

  return (
    <DeleteAllForm
      phrase={DELETE_ALL_PHRASE}
      labels={{
        title: t("stats.deleteAll.title"),
        total: t("stats.deleteAll.total", { count: count.data ?? 0 }),
        warning: t("stats.deleteAll.warning"),
        download: t("stats.deleteAll.download"),
        prompt: t("stats.deleteAll.prompt", { phrase: DELETE_ALL_PHRASE }),
        submit: t("stats.deleteAll.submit"),
        close: t("stats.deleteAll.close"),
        done: (deleted) => t("stats.deleteAll.done", { count: deleted }),
      }}
      onClose={onClose}
      onDownload={() => downloadStatsCsv("all")}
      onDelete={async (confirmation) => (await remove.mutateAsync(confirmation)).deleted ?? 0}
      onDeleted={onDeleted}
    />
  )
}

type DeleteAllStatsDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted?: () => void
}

export function DeleteAllStatsDialog({ open, onOpenChange, onDeleted }: DeleteAllStatsDialogProps) {
  return (
    <DeleteAllDialog open={open} onOpenChange={onOpenChange}>
      <DeleteAllBody onClose={() => onOpenChange(false)} onDeleted={onDeleted} />
    </DeleteAllDialog>
  )
}
