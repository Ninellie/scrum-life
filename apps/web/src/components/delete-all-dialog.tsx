import { useId, useState, type FormEvent, type ReactNode } from "react"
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

export type DeleteAllLabels = {
  title: string
  total: string
  warning: string
  download: string
  prompt: string
  submit: string
  close: string
  done: (deleted: number) => string
}

type DeleteAllFormProps = {
  phrase: string
  labels: DeleteAllLabels
  onClose: () => void
  onDownload: () => Promise<void>
  /** Resolves to the number of deleted records. */
  onDelete: (confirmation: string) => Promise<number>
  onDeleted?: () => void
}

export function DeleteAllForm({
  phrase,
  labels,
  onClose,
  onDownload,
  onDelete,
  onDeleted,
}: DeleteAllFormProps) {
  const { t } = useTranslation()
  const phraseInputId = useId()
  const [confirmation, setConfirmation] = useState("")
  const [isPending, setIsPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [deleted, setDeleted] = useState<number | null>(null)
  const [downloadError, setDownloadError] = useState<string | null>(null)

  const canDelete = confirmation === phrase && !isPending

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canDelete) {
      return
    }

    setIsPending(true)
    setError(null)
    try {
      setDeleted(await onDelete(confirmation))
      onDeleted?.()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : String(caught))
    } finally {
      setIsPending(false)
    }
  }

  async function handleDownload() {
    setDownloadError(null)
    try {
      await onDownload()
    } catch (caught) {
      setDownloadError(caught instanceof Error ? caught.message : String(caught))
    }
  }

  if (deleted !== null) {
    return (
      <div className="flex flex-col gap-4">
        <DialogHeader>
          <DialogTitle>{labels.title}</DialogTitle>
        </DialogHeader>
        <Alert>
          <AlertDescription>{labels.done(deleted)}</AlertDescription>
        </Alert>
        <DialogFooter>
          <Button autoFocus onClick={onClose}>
            {labels.close}
          </Button>
        </DialogFooter>
      </div>
    )
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>{labels.title}</DialogTitle>
        <DialogDescription>{labels.total}</DialogDescription>
      </DialogHeader>
      <Alert variant="destructive">
        <AlertDescription>{labels.warning}</AlertDescription>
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
          {labels.download}
        </Button>
        {downloadError ? <p className="text-sm text-destructive">{downloadError}</p> : null}
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor={phraseInputId} className="text-sm">
          {labels.prompt}
        </label>
        <Input
          id={phraseInputId}
          autoComplete="off"
          spellCheck={false}
          value={confirmation}
          placeholder={phrase}
          onChange={(event) => setConfirmation(event.target.value)}
        />
      </div>
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      <DialogFooter>
        <Button type="button" variant="outline" autoFocus disabled={isPending} onClick={onClose}>
          {t("common.cancel")}
        </Button>
        <Button
          type="submit"
          variant="destructive"
          className="bg-destructive text-white hover:bg-destructive/90"
          disabled={!canDelete}
        >
          {isPending ? <Spinner data-icon="inline-start" /> : null}
          {labels.submit}
        </Button>
      </DialogFooter>
    </form>
  )
}

type DeleteAllDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
}

export function DeleteAllDialog({ open, onOpenChange, children }: DeleteAllDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
        {children}
      </DialogContent>
    </Dialog>
  )
}
