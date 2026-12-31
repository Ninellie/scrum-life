import { useState, type ChangeEvent } from "react"
import { UploadIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ApiError } from "@/api/api-error"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { useImportTasks, type TaskImportReport } from "@/tasks/use-tasks"

function CsvImportBody() {
  const { t } = useTranslation()
  const importer = useImportTasks()
  const [file, setFile] = useState<File | null>(null)
  const [report, setReport] = useState<TaskImportReport | null>(null)

  const error = importer.error instanceof ApiError ? importer.error.message : null
  const errors = report?.errors ?? []

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0] ?? null
    setFile(selected)
    setReport(null)
    importer.reset()

    if (selected) {
      importer.mutate({ file: selected, dryRun: true }, { onSuccess: setReport })
    }
  }

  function handleImport() {
    if (file) {
      importer.mutate({ file, dryRun: false }, { onSuccess: setReport })
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <Input
        type="file"
        accept=".csv,text/csv"
        aria-label={t("tasks.import.title")}
        onChange={handleFileChange}
      />

      {importer.isPending ? <Spinner /> : null}

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {report?.committed ? (
        <Alert>
          <AlertDescription>{t("tasks.import.done", { count: report.imported })}</AlertDescription>
        </Alert>
      ) : null}

      {report && !report.committed && errors.length > 0 ? (
        <Alert variant="destructive">
          <AlertDescription>
            <ul className="flex max-h-60 flex-col gap-1 overflow-y-auto">
              {errors.map((item, index) => (
                <li key={index}>
                  {t("budget.import.row", { row: item.row })}: {item.field} — {item.message}
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      ) : null}

      {report && !report.committed && errors.length === 0 ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm">
            {t("tasks.import.preview", {
              count: report.imported,
              projects: report.projectsCreated,
              milestones: report.milestonesCreated,
              categories: report.categoriesCreated,
            })}
          </span>
          <Button disabled={importer.isPending} onClick={handleImport}>
            <UploadIcon data-icon="inline-start" />
            {t("budget.import.submit")}
          </Button>
        </div>
      ) : null}
    </div>
  )
}

type TasksCsvImportDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function TasksCsvImportDialog({ open, onOpenChange }: TasksCsvImportDialogProps) {
  const { t } = useTranslation()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("tasks.import.title")}</DialogTitle>
          <DialogDescription>{t("tasks.import.format")}</DialogDescription>
        </DialogHeader>
        <CsvImportBody />
      </DialogContent>
    </Dialog>
  )
}
