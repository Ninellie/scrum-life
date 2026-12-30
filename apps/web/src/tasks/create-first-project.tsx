import { useState, type FormEvent } from "react"
import { FolderPlusIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ApiError } from "@/api/api-error"
import { ColorPicker } from "@/components/color-picker"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { CATEGORY_PALETTE } from "@/lib/category-colors"
import { useCreateProject } from "@/tasks/use-tasks"

const NAME_INPUT_ID = "create-first-project-name"

export function CreateFirstProject() {
  const { t } = useTranslation()
  const create = useCreateProject()
  const [name, setName] = useState("")
  const [color, setColor] = useState<string>(CATEGORY_PALETTE[0])
  const [localError, setLocalError] = useState<string | null>(null)

  const apiError = create.error instanceof ApiError ? create.error : null
  const nameErrors = apiError?.fieldErrors.name?.map((message) => ({ message }))
  const colorErrors = apiError?.fieldErrors.color?.map((message) => ({ message }))

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLocalError(null)

    const trimmed = name.trim()
    if (!trimmed) {
      setLocalError(t("tasks.projectNameRequired"))
      return
    }

    create.mutate({ name: trimmed, color })
  }

  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <FolderPlusIcon />
        </EmptyMedia>
        <EmptyTitle>{t("tasks.createProjectTitle")}</EmptyTitle>
        <EmptyDescription>{t("tasks.createProjectDescription")}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent className="w-full max-w-sm">
        <form onSubmit={handleSubmit} className="flex w-full flex-col gap-4">
          <FieldGroup className="gap-4">
            <Field data-invalid={Boolean(localError || nameErrors)}>
              <FieldLabel htmlFor={NAME_INPUT_ID}>{t("tasks.projectName")}</FieldLabel>
              <Input
                id={NAME_INPUT_ID}
                maxLength={64}
                autoComplete="off"
                value={name}
                aria-invalid={Boolean(localError || nameErrors)}
                onChange={(event) => setName(event.target.value)}
              />
              <FieldError errors={localError ? [{ message: localError }] : nameErrors} />
            </Field>
            <Field data-invalid={Boolean(colorErrors)}>
              <FieldLabel>{t("tasks.projectColor")}</FieldLabel>
              <ColorPicker
                value={color}
                label={t("tasks.projectColor")}
                disabled={create.isPending}
                onChange={setColor}
              />
              <FieldError errors={colorErrors} />
            </Field>
          </FieldGroup>
          {apiError && !nameErrors && !colorErrors ? (
            <Alert variant="destructive">
              <AlertDescription>{apiError.message}</AlertDescription>
            </Alert>
          ) : null}
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? <Spinner data-icon="inline-start" /> : null}
            {t("tasks.createProject")}
          </Button>
        </form>
      </EmptyContent>
    </Empty>
  )
}
