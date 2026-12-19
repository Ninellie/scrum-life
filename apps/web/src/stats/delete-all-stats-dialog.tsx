import { useState, type FormEvent } from "react"
import { DownloadIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ApiError } from "@/api/api-error"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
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
  const [confirmation, setConfirmation] = useState("")
  const [deleted, setDeleted] = useState<number | null>(null)
  const [downloadError, setDownloadError] = useState<string | null>(null)

  const error = remove.error instanceof ApiError ? remove.error.message : null
  const canDelete = confirmation === DELETE_ALL_PHRASE && !remove.isPending

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canDelete) {
      return
    }

    remove.mutate(confirmation, {
      onSuccess: (result) => {
        setDeleted(result.deleted ?? 0)
        onDeleted?.()
      },
    })
  }

  async function handleDownload() {
    setDownloadError(null)
    try {
      await downloadStatsCsv("all")
    } catch (caught) {
      setDownloadError(caught instanceof Error ? caught.message : String(caught))
    }
  }

  if (deleted !== null) {
    return (
      <div className="flex flex-col gap-4">
        <DialogHeader>
          <DialogTitle>{t("stats.deleteAll.title")}</DialogTitle>
        </DialogHeader>
        <Alert>
          <AlertDescription>{t("stats.deleteAll.done", { count: deleted })}</AlertDescription>
        </Alert>
        <DialogFooter>
          <Button autoFocus onClick={onClose}>
            {t("stats.deleteAll.close")}
          </Button>
        </DialogFooter>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>{t("stats.deleteAll.title")}</DialogTitle>
        <DialogDescription>
          {t("stats.deleteAll.total", { count: count.data ?? 0 })}
        </DialogDescription>
      </DialogHeader>
      <Alert variant="destructive">
        <AlertDescription>{t("stats.deleteAll.warning")}</AlertDescription>
      </Alert>
      <div>
        <Button
          type="button"
          variant="link"
          size="sm"
          className="h-auto px-0"
          onClick={() => void handleDownload()}
        >
          <DownloadIcon data-icon="inline-start" />
          {t("stats.deleteAll.download")}
        </Button>
        {downloadError ? <p className="text-sm text-destructive">{downloadError}</p> : null}
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="delete-all-stats-phrase" className="text-sm">
          {t("stats.deleteAll.prompt", { phrase: DELETE_ALL_PHRASE })}
        </label>
        <Input
          id="delete-all-stats-phrase"
          autoComplete="off"
          spellCheck={false}
          value={confirmation}
          placeholder={DELETE_ALL_PHRASE}
          onChange={(event) => setConfirmation(event.target.value)}
        />
      </div>
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          autoFocus
          disabled={remove.isPending}
          onClick={onClose}
        >
          {t("common.cancel")}
        </Button>
        <Button
          type="submit"
          variant="destructive"
          className="bg-destructive text-white hover:bg-destructive/90"
          disabled={!canDelete}
        >
          {remove.isPending ? <Spinner data-icon="inline-start" /> : null}
          {t("stats.deleteAll.submit")}
        </Button>
      </DialogFooter>
    </form>
  )
}

type DeleteAllStatsDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted?: () => void
}

export function DeleteAllStatsDialog({ open, onOpenChange, onDeleted }: DeleteAllStatsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
        <DeleteAllBody onClose={() => onOpenChange(false)} onDeleted={onDeleted} />
      </DialogContent>
    </Dialog>
  )
}
