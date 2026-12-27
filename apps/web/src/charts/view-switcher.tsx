import { useRef, useState, type FocusEvent, type ReactNode } from "react"
import { PlusIcon, SettingsIcon, Trash2Icon, XIcon } from "lucide-react"
import { useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { ApiError, unwrap } from "@/api/api-error"
import { api } from "@/api/client"
import { CellInput } from "@/budget/cell-input"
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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"

type ViewSwitcherProps = {
  userId: string
  page: PresetPage
  data: PageViewsDto
  snapshot: PagePresetSnapshot
  saveAction?: ReactNode
  pageActions?: ReactNode
  createAction?: ReactNode
  children?: ReactNode
}

function viewErrorMessage(caught: unknown, t: (key: string) => string) {
  if (caught instanceof ApiError && caught.status === 409) {
    return t("charts.views.lastView")
  }

  return caught instanceof Error ? caught.message : t("common.error")
}

function viewLabel(name: string | null | undefined) {
  return name?.trim() ? name : "View"
}

export function ViewSwitcher({
  userId,
  page,
  data,
  snapshot,
  saveAction,
  pageActions,
  createAction,
  children,
}: ViewSwitcherProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const views = data.views ?? []
  const active = views.find((view) => view.id === data.activeViewId) ?? views[0]
  const [chromeActive, setChromeActive] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<PageViewDto | null>(null)
  const [settingsName, setSettingsName] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const focusNameRef = useRef(false)
  const skipNameSyncRef = useRef(false)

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

  function openSettings(open: boolean) {
    setSettingsOpen(open)
    setError(null)
    if (open) {
      if (skipNameSyncRef.current) {
        skipNameSyncRef.current = false
        return
      }

      setSettingsName(active?.name ?? "")
      return
    }

    focusNameRef.current = false
  }

  function focusNameInput() {
    document.getElementById("view-settings-name")?.focus()
  }

  async function createView() {
    if (pending) {
      return
    }

    setPending(true)
    setError(null)
    try {
      const created = await unwrap(
        api.POST("/api/users/me/presets/{page}/views", {
          params: { path: { page } },
          body: { name: "", charts: snapshot.charts, filters: snapshot.filters },
        })
      )
      queryClient.setQueryData<PageViewsDto>(presetKey(userId, page), (current) => {
        const viewsNext = [...(current?.views ?? []), created]
        return { activeViewId: created.id, views: viewsNext }
      })
      setSettingsName(created.name ?? "")
      focusNameRef.current = true
      if (settingsOpen) {
        focusNameInput()
        return
      }

      skipNameSyncRef.current = true
      setSettingsOpen(true)
    } catch (caught) {
      toast.error(viewErrorMessage(caught, t))
    } finally {
      setPending(false)
    }
  }

  async function saveRename() {
    const trimmed = settingsName.trim()
    if (!active?.id || trimmed === active.name || pending) {
      return
    }

    setPending(true)
    setError(null)
    try {
      const saved = await unwrap(
        api.PUT("/api/users/me/presets/{page}/views/{id}", {
          params: { path: { page, id: active.id } },
          body: {
            name: trimmed,
            charts: active.charts ?? [],
            filters: active.filters ?? {},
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
      setSettingsOpen(false)
    } catch (caught) {
      setError(viewErrorMessage(caught, t))
    } finally {
      setPending(false)
    }
  }

  function onChromeBlur(event: FocusEvent<HTMLDivElement>) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setChromeActive(false)
    }
  }

  if (!active) {
    return children ?? null
  }

  const createVisible = chromeActive || pending

  return (
    <div
      className="flex flex-col gap-2"
      onMouseEnter={() => setChromeActive(true)}
      onMouseLeave={() => setChromeActive(false)}
      onFocusCapture={() => setChromeActive(true)}
      onBlurCapture={onChromeBlur}
    >
      <div className="flex shrink-0 items-center gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto">
          {views.map((view) => (
            <Button
              key={view.id}
              type="button"
              variant="toolbar"
              size="sm"
              className="min-w-20 max-w-40 shrink-0 font-normal"
              aria-pressed={view.id === active.id}
              onClick={() => {
                if (view.id) {
                  void selectView(view.id)
                }
              }}
            >
              <span className="truncate">{viewLabel(view.name)}</span>
            </Button>
          ))}
          <Button
            type="button"
            variant="toolbar"
            size="icon-sm"
            className={cn(
              "shrink-0 transition-all duration-200",
              createVisible
                ? "scale-100 opacity-100"
                : "max-md:scale-100 max-md:opacity-100 md:pointer-events-none md:scale-95 md:opacity-0 [@media(hover:none)]:scale-100 [@media(hover:none)]:opacity-100"
            )}
            aria-label={t("charts.views.create")}
            disabled={pending}
            onClick={() => void createView()}
          >
            <PlusIcon />
          </Button>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {saveAction}
          {pageActions}
          <Popover open={settingsOpen} onOpenChange={openSettings}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="toolbar"
                size="icon-sm"
                aria-label={t("charts.views.settings")}
                aria-pressed={settingsOpen}
              >
                <SettingsIcon />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              className="w-72 max-w-[calc(100vw-2rem)]"
              onOpenAutoFocus={(event) => {
                event.preventDefault()
                if (focusNameRef.current) {
                  focusNameInput()
                }
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-medium">{t("charts.views.settings")}</p>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="size-7 bg-secondary"
                  aria-label={t("common.close")}
                  onClick={() => openSettings(false)}
                >
                  <XIcon />
                </Button>
              </div>
              <form
                className="flex flex-col gap-4"
                onSubmit={(event) => {
                  event.preventDefault()
                  void saveRename()
                }}
              >
                <CellInput
                  id="view-settings-name"
                  value={settingsName}
                  maxLength={32}
                  aria-label={t("charts.views.name")}
                  className="bg-input/50 hover:bg-input/50 focus:bg-background"
                  onChange={(event) => setSettingsName(event.target.value)}
                  onBlur={() => void saveRename()}
                />
                {error && settingsOpen ? <p className="text-sm text-destructive">{error}</p> : null}
                <Button
                  type="button"
                  variant="toolbar"
                  size="sm"
                  className="w-full justify-start font-normal text-foreground hover:text-destructive"
                  disabled={views.length <= 1 || pending}
                  onClick={() => {
                    setError(null)
                    setDeleteTarget(active)
                  }}
                >
                  <Trash2Icon data-icon="inline-start" />
                  {t("charts.views.deleteTitle")}
                </Button>
              </form>
            </PopoverContent>
          </Popover>
          {createAction}
        </div>
      </div>
      {children ? <Separator /> : null}
      {children}

      <Dialog open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("charts.views.deleteTitle")}</DialogTitle>
            <DialogDescription>
              {t("charts.views.deleteDescription", { name: viewLabel(deleteTarget?.name) })}
            </DialogDescription>
          </DialogHeader>
          {error && deleteTarget ? <p className="text-sm text-destructive">{error}</p> : null}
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
