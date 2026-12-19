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
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { useImportStats, type StatImportReport } from "@/stats/use-stats"

function CsvImportBody() {
  const { t } = useTranslation()
  const importer = useImportStats()
  const [file, setFile] = useState<File | null>(null)
  const [report, setReport] = useState<StatImportReport | null>(null)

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
        aria-label={t("stats.import.title")}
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
          <AlertDescription>{t("stats.import.done", { count: report.imported })}</AlertDescription>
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
            {t("stats.import.preview", {
              count: report.imported,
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

export function StatsCsvImportDialog() {
  const { t } = useTranslation()

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          aria-label={t("stats.import.title")}
          title={t("stats.import.title")}
        >
          <UploadIcon />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("stats.import.title")}</DialogTitle>
          <DialogDescription>{t("stats.import.format")}</DialogDescription>
        </DialogHeader>
        <CsvImportBody />
      </DialogContent>
    </Dialog>
  )
}
