import { useState, type FormEvent } from "react"
import { CheckIcon, ChevronDownIcon } from "lucide-react"
import { useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { ApiError, unwrap } from "@/api/api-error"
import { api } from "@/api/client"
import {
  presetKey,
  type PagePresetSnapshot,
  type PageViewDto,
  type PageViewsDto,
  type PresetPage,
} from "@/charts/use-page-preset"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"

type ViewSwitcherProps = {
  userId: string
  page: PresetPage
  data: PageViewsDto
  snapshot: PagePresetSnapshot
}

type NameDialogMode = "create" | "rename"

function viewErrorMessage(caught: unknown, t: (key: string) => string) {
  if (caught instanceof ApiError && caught.status === 409) {
    if (caught.message.toLowerCase().includes("last view")) {
      return t("charts.views.lastView")
    }

    return t("charts.views.nameTaken")
  }

  return caught instanceof Error ? caught.message : t("common.error")
}

export function ViewSwitcher({ userId, page, data, snapshot }: ViewSwitcherProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const views = data.views ?? []
  const active = views.find((view) => view.id === data.activeViewId) ?? views[0]
  const [nameMode, setNameMode] = useState<NameDialogMode | null>(null)
  const [renameTarget, setRenameTarget] = useState<PageViewDto | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<PageViewDto | null>(null)
  const [name, setName] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: presetKey(userId, page) })
  }

  async function selectView(viewId: string) {
    if (!active?.id || viewId === active.id) {
      return
    }

    try {
      await unwrap(
        api.PUT("/api/users/me/presets/{page}/active", {
          params: { path: { page } },
          body: { viewId },
        })
      )
      queryClient.setQueryData<PageViewsDto>(presetKey(userId, page), (current) =>
        current ? { ...current, activeViewId: viewId } : current
      )
    } catch (caught) {
      toast.error(viewErrorMessage(caught, t))
    }
  }

  function openCreate() {
    setError(null)
    setName("")
    setNameMode("create")
  }

  function openRename(view: PageViewDto) {
    setError(null)
    setRenameTarget(view)
    setName(view.name ?? "")
    setNameMode("rename")
  }

  async function submitName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed || pending) {
      return
    }

    setPending(true)
    setError(null)
    try {
      if (nameMode === "create") {
        const created = await unwrap(
          api.POST("/api/users/me/presets/{page}/views", {
            params: { path: { page } },
            body: { name: trimmed, charts: snapshot.charts, filters: snapshot.filters },
          })
        )
        queryClient.setQueryData<PageViewsDto>(presetKey(userId, page), (current) => {
          const viewsNext = [...(current?.views ?? []), created]
          return { activeViewId: created.id, views: viewsNext }
        })
      } else if (renameTarget?.id) {
        const saved = await unwrap(
          api.PUT("/api/users/me/presets/{page}/views/{id}", {
            params: { path: { page, id: renameTarget.id } },
            body: {
              name: trimmed,
              charts: renameTarget.charts ?? [],
              filters: renameTarget.filters ?? {},
            },
          })
        )
        queryClient.setQueryData<PageViewsDto>(presetKey(userId, page), (current) => {
          if (!current) {
            return current
          }

          return {
            ...current,
            views: (current.views ?? []).map((view) => (view.id === saved.id ? saved : view)),
          }
        })
      }

      setNameMode(null)
    } catch (caught) {
      setError(viewErrorMessage(caught, t))
    } finally {
      setPending(false)
    }
  }

  async function confirmDelete() {
    if (!deleteTarget?.id || pending) {
      return
    }

    setPending(true)
    setError(null)
    try {
      await unwrap(
        api.DELETE("/api/users/me/presets/{page}/views/{id}", {
          params: { path: { page, id: deleteTarget.id } },
        })
      )
      await refresh()
      setDeleteTarget(null)
    } catch (caught) {
      setError(viewErrorMessage(caught, t))
    } finally {
      setPending(false)
    }
  }

  if (!active) {
    return null
  }

  return (
    <div className="flex items-center gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="toolbar" size="sm" className="font-normal">
            {active.name}
            <ChevronDownIcon className="text-muted-foreground" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          <DropdownMenuGroup>
            {views.map((view) => (
              <DropdownMenuItem
                key={view.id}
                onSelect={() => {
                  if (view.id) {
                    void selectView(view.id)
                  }
                }}
              >
                <span className="flex-1 truncate">{view.name}</span>
                {view.id === active.id ? <CheckIcon /> : null}
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem onSelect={openCreate}>{t("charts.views.create")}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => openRename(active)}>
              {t("charts.views.rename")}
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              disabled={views.length <= 1}
              onSelect={() => {
                setError(null)
                setDeleteTarget(active)
              }}
            >
              {t("charts.views.delete")}
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={nameMode !== null} onOpenChange={(open) => !open && setNameMode(null)}>
        <DialogContent>
          <form onSubmit={(event) => void submitName(event)} className="flex flex-col gap-4">
            <DialogHeader>
              <DialogTitle>
                {nameMode === "rename" ? t("charts.views.renameTitle") : t("charts.views.createTitle")}
              </DialogTitle>
              <DialogDescription>
                {nameMode === "rename"
                  ? t("charts.views.renameDescription")
                  : t("charts.views.createDescription")}
              </DialogDescription>
            </DialogHeader>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="view-name">{t("charts.views.name")}</FieldLabel>
                <Input
                  id="view-name"
                  value={name}
                  maxLength={64}
                  autoFocus
                  onChange={(event) => setName(event.target.value)}
                />
              </Field>
            </FieldGroup>
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setNameMode(null)}>
                {t("common.cancel")}
              </Button>
              <Button type="submit" disabled={!name.trim() || pending}>
                {pending ? <Spinner data-icon="inline-start" /> : null}
                {t("common.save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("charts.views.deleteTitle")}</DialogTitle>
            <DialogDescription>
              {t("charts.views.deleteDescription", { name: deleteTarget?.name ?? "" })}
            </DialogDescription>
          </DialogHeader>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={pending || views.length <= 1}
              onClick={() => void confirmDelete()}
            >
              {pending ? <Spinner data-icon="inline-start" /> : null}
              {t("common.delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
