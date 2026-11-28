import { useState, type ChangeEvent } from "react"
import { UploadIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ApiError } from "@/api/api-error"
import { useImportTransactions, type ImportReport } from "@/budget/use-budget"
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

function CsvImportBody() {
  const { t } = useTranslation()
  const importer = useImportTransactions()
  const [file, setFile] = useState<File | null>(null)
  const [report, setReport] = useState<ImportReport | null>(null)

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
          aria-label={t("budget.import.title")}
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
            <AlertDescription>
              {t("budget.import.done", { count: report.imported })}
            </AlertDescription>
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
              {t("budget.import.preview", {
                count: report.imported,
                categories: report.categoriesCreated,
                places: report.placesCreated,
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

export function CsvImportDialog() {
  const { t } = useTranslation()

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          aria-label={t("budget.import.title")}
          title={t("budget.import.title")}
        >
          <UploadIcon />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("budget.import.title")}</DialogTitle>
          <DialogDescription>{t("budget.import.format")}</DialogDescription>
        </DialogHeader>
        <CsvImportBody />
      </DialogContent>
    </Dialog>
  )
}
