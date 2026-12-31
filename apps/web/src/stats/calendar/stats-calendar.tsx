import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { XIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { todayLocal } from "@/budget/budget-utils"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { UNDO_TOAST_MS } from "@/lib/undo-toast"
import {
  CalendarGrid,
  type CalendarGridHandle,
  type VisibleDays,
} from "@/stats/calendar/calendar-grid"
import { CalendarSidebar } from "@/stats/calendar/calendar-sidebar"
import { DraftPanel, type Draft } from "@/stats/calendar/draft-panel"
import type { StatFormValues } from "@/stats/calendar/stat-form"
import { StatPanel } from "@/stats/calendar/stat-panel"
import { DragGhost } from "@/stats/calendar/drag-ghost"
import { TaskTemplates } from "@/stats/calendar/task-templates"
import type { DragPreview } from "@/stats/calendar/use-drag-create"
import { useDragTask } from "@/stats/calendar/use-drag-task"
import { cn } from "@/lib/utils"
import { useCategoryColor } from "@/stats/stat-colors"
import { editStat, useStatsWithDrafts, type StatPatch } from "@/stats/stat-editor"
import { endOf, shiftDate, timePart, weekStartOf } from "@/stats/stat-time"
import {
  useCreateStat,
  useDeleteStat,
  useStatCategories,
  useStatsWeeks,
  type Stat,
} from "@/stats/use-stats"
import type { Task } from "@/tasks/use-tasks"

const NARROW_WIDTH_PX = 1100
const DATA_DEBOUNCE_MS = 120
const PREFETCH_DAYS = 7
const EDITABLE_TARGET = "input, textarea, select, [contenteditable='true'], [role='dialog']"
const KEEP_SELECTION =
  "[data-event-id], [data-slot='popover-content'], [data-slot='dialog-content'], [data-slot='dialog-overlay'], [role='dialog']"
const OVERLAY_TARGET =
  "[data-slot='popover-content'], [data-slot='dialog-content'], [role='dialog']"

// Where the calendar was scrolled to when the page was left.
let rememberedFirstDay: string | null = null

function useContainerWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    const node = ref.current
    if (!node) {
      return
    }

    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return { ref, width }
}

function useDebounced<T>(value: T, delay: number) {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])

  return debounced
}

function newDraft(preview: DragPreview, committed: boolean): Draft {
  return { name: "", categoryId: null, description: null, taskId: null, ...preview, committed }
}

/** Fields the user changed while the event was being created. */
function changesSince(created: Stat, draft: Draft): StatPatch {
  const patch: StatPatch = {}
  const name = draft.name?.trim() || null

  if (name !== (created.name ?? null)) {
    patch.name = name
  }
  if (draft.description !== (created.description ?? null)) {
    patch.description = draft.description
  }
  if (draft.categoryId !== (created.categoryId ?? null)) {
    patch.categoryId = draft.categoryId
  }
  if (draft.taskId !== (created.taskId ?? null)) {
    patch.taskId = draft.taskId
  }
  if (draft.startAt !== created.startAt) {
    patch.startAt = draft.startAt
  }
  if (draft.durationMinutes !== created.durationMinutes) {
    patch.durationMinutes = draft.durationMinutes
  }

  return patch
}

function toInput(stat: Stat) {
  return {
    name: stat.name ?? null,
    description: stat.description ?? null,
    categoryId: stat.categoryId ?? null,
    startAt: stat.startAt!,
    durationMinutes: stat.durationMinutes!,
    taskId: stat.taskId ?? null,
  }
}

export function StatsCalendar() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { ref: containerRef, width } = useContainerWidth()
  const narrow = width > 0 && width < NARROW_WIDTH_PX
  const gridRef = useRef<CalendarGridHandle>(null)
  const panelRef = useRef<HTMLElement>(null)
  const [initialDate] = useState(() => rememberedFirstDay ?? weekStartOf(todayLocal()))
  const [visible, setVisible] = useState<VisibleDays>(() => ({
    first: initialDate,
    last: shiftDate(initialDate, 6),
  }))
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [focusId, setFocusId] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const draftRef = useRef<Draft | null>(null)
  const creatingRef = useRef(false)

  const categories = useStatCategories()
  const colorOf = useCategoryColor()
  const { mutateAsync: createStat } = useCreateStat()
  const { mutateAsync: deleteStat } = useDeleteStat()

  const loadedDays = useDebounced(visible, DATA_DEBOUNCE_MS)
  const weekStarts = useMemo(() => {
    const first = weekStartOf(shiftDate(loadedDays.first, -PREFETCH_DAYS))
    const last = shiftDate(loadedDays.last, PREFETCH_DAYS)
    const weeks: string[] = []
    for (let week = first; week <= last; week = shiftDate(week, 7)) {
      weeks.push(week)
    }
    return weeks
  }, [loadedDays])
  const loaded = useStatsWeeks(weekStarts)
  const stats = useStatsWithDrafts(loaded.stats)

  const categoryNames = useMemo(
    () => new Map((categories.data ?? []).map((category) => [category.id!, category.name!])),
    [categories.data]
  )
  const selected = useMemo(() => stats.find((stat) => stat.id === selectedId), [stats, selectedId])

  const updateDraft = useCallback((next: Draft | null) => {
    draftRef.current = next
    setDraft(next)
  }, [])

  const handleVisibleChange = useCallback((next: VisibleDays) => {
    rememberedFirstDay = next.first
    setVisible(next)
  }, [])

  const handleDraftPreview = useCallback(
    (preview: DragPreview) => {
      if (!creatingRef.current) {
        setSelectedId(null)
        updateDraft(newDraft(preview, false))
      }
    },
    [updateDraft]
  )

  const handleDraftCommit = useCallback(
    (preview: DragPreview) => {
      if (!creatingRef.current) {
        updateDraft({
          ...(draftRef.current ?? newDraft(preview, true)),
          ...preview,
          committed: true,
        })
      }
    },
    [updateDraft]
  )

  const handleDraftCancel = useCallback(() => {
    if (!creatingRef.current) {
      updateDraft(null)
    }
  }, [updateDraft])

  const undoCreate = useCallback(
    async (id: string) => {
      try {
        await deleteStat(id)
        setSelectedId((current) => (current === id ? null : current))
      } catch (error) {
        toast.error(error instanceof Error ? error.message : t("common.error"))
      }
    },
    [deleteStat, t]
  )

  async function createFromDraft(source: Draft) {
    creatingRef.current = true

    try {
      const created = await createStat({
        name: source.name?.trim() || null,
        description: source.description,
        categoryId: source.categoryId,
        startAt: source.startAt,
        durationMinutes: source.durationMinutes,
        taskId: source.taskId,
      })
      const latest = draftRef.current ?? source
      const nameInput = document.querySelector<HTMLInputElement>("[data-stat-name]")
      const keepNameFocus = document.activeElement === nameInput
      updateDraft(null)
      setSelectedId(created.id!)
      if (keepNameFocus) {
        setFocusId(created.id!)
      }

      const patch = changesSince(created, latest)
      if (Object.keys(patch).length > 0) {
        editStat(queryClient, created, patch)
      }

      toast(t("stats.calendar.created"), {
        duration: UNDO_TOAST_MS,
        action: { label: t("stats.calendar.undo"), onClick: () => void undoCreate(created.id!) },
      })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("common.error"))
    } finally {
      creatingRef.current = false
    }
  }

  async function createFromTask(task: Task, target: DragPreview) {
    handleDraftCancel()

    try {
      const created = await createStat({
        name: task.name ?? null,
        description: null,
        categoryId: task.categoryId ?? null,
        taskId: task.id!,
        ...target,
      })
      setSelectedId(created.id!)
      toast(t("stats.calendar.created"), {
        duration: UNDO_TOAST_MS,
        action: { label: t("stats.calendar.undo"), onClick: () => void undoCreate(created.id!) },
      })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("common.error"))
    }
  }

  const taskDrag = useDragTask((task, target) => void createFromTask(task, target))

  function handleDraftFieldChange(patch: Partial<StatFormValues>) {
    const current = draftRef.current
    if (!current) {
      return
    }

    const next = { ...current, ...patch }
    updateDraft(next)
    if (next.name?.trim() && !creatingRef.current) {
      void createFromDraft(next)
    }
  }

  const restore = useCallback(
    async (stat: Stat) => {
      try {
        const restored = await createStat(toInput(stat))
        setSelectedId(restored.id!)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : t("common.error"))
      }
    },
    [createStat, t]
  )

  const duplicate = useCallback(
    async (stat: Stat) => {
      try {
        const created = await createStat(toInput(stat))
        setSelectedId(created.id!)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : t("common.error"))
      }
    },
    [createStat, t]
  )

  const deleteWithUndo = useCallback(
    async (stat: Stat) => {
      try {
        await deleteStat(stat.id!)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : t("common.error"))
        return
      }

      setSelectedId((current) => (current === stat.id ? null : current))
      toast(t("stats.calendar.deleted"), {
        duration: UNDO_TOAST_MS,
        action: { label: t("stats.calendar.undo"), onClick: () => void restore(stat) },
      })
    },
    [deleteStat, restore, t]
  )

  const goTo = useCallback((date: string) => gridRef.current?.scrollToDate(date), [])

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target
      const inOverlay = target instanceof Element && target.closest(OVERLAY_TARGET)
      const editable = target instanceof Element && target.closest(EDITABLE_TARGET)

      if (event.key === "Escape") {
        if (!selectedId || inOverlay) {
          return
        }

        event.preventDefault()
        setSelectedId(null)
        return
      }

      if (editable || inOverlay) {
        return
      }

      if (
        (event.key === "ArrowLeft" || event.key === "ArrowRight") &&
        !event.altKey &&
        !event.metaKey
      ) {
        event.preventDefault()
        const direction = event.key === "ArrowLeft" ? -1 : 1
        goTo(
          event.ctrlKey
            ? shiftDate(weekStartOf(visible.first), direction * 7)
            : shiftDate(visible.first, direction)
        )
        return
      }

      if (!selected) {
        return
      }

      if (event.key === "Delete") {
        event.preventDefault()
        void deleteWithUndo(selected)
        return
      }

      if (
        event.code === "KeyD" &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !event.repeat
      ) {
        event.preventDefault()
        void duplicate(selected)
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [selected, selectedId, deleteWithUndo, duplicate, goTo, visible.first])

  useEffect(() => {
    if (!selectedId) {
      return
    }

    function handlePointerDown(event: PointerEvent) {
      const target = event.target
      if (!(target instanceof Element)) {
        return
      }

      if (panelRef.current?.contains(target) || target.closest(KEEP_SELECTION)) {
        return
      }

      setSelectedId(null)
    }

    window.addEventListener("pointerdown", handlePointerDown)
    return () => window.removeEventListener("pointerdown", handlePointerDown)
  }, [selectedId])

  const handleSelect = useCallback(
    (id: string) => {
      handleDraftCancel()
      setSelectedId(id)
    },
    [handleDraftCancel]
  )

  const handleFocusHandled = useCallback(() => setFocusId(null), [])
  const handleMove = useCallback(
    (stat: Stat, startAt: string) => {
      if (startAt !== stat.startAt) {
        editStat(queryClient, stat, { startAt })
      }
    },
    [queryClient]
  )
  const handleResize = useCallback(
    (stat: Stat, startAt: string, durationMinutes: number) => {
      if (startAt !== stat.startAt || durationMinutes !== stat.durationMinutes) {
        editStat(queryClient, stat, { startAt, durationMinutes })
      }
    },
    [queryClient]
  )

  const panelOpen = selectedId !== null || draft !== null

  return (
    <div ref={containerRef} className="relative flex min-h-0 flex-1 overflow-hidden bg-background">
      <CalendarSidebar
        firstDay={visible.first}
        lastDay={visible.last}
        onToday={() => goTo(weekStartOf(todayLocal()))}
        onShiftWeeks={(weeks) => goTo(shiftDate(visible.first, weeks * 7))}
        onSelectDate={(date) => goTo(weekStartOf(date))}
      >
        <TaskTemplates
          firstDay={loadedDays.first}
          lastDay={loadedDays.last}
          onTaskPointerDown={taskDrag.onPointerDown}
        />
      </CalendarSidebar>
      {taskDrag.drag ? (
        <DragGhost
          grab={taskDrag.drag.grab}
          label={taskDrag.drag.task.name || t("tasks.untitled")}
          interval={
            taskDrag.preview
              ? `${timePart(taskDrag.preview.startAt)}–${timePart(endOf(taskDrag.preview.startAt, taskDrag.preview.durationMinutes))}`
              : ""
          }
          color={colorOf(taskDrag.drag.task.categoryId)}
        />
      ) : null}
      <div className="relative flex min-w-0 flex-1 flex-col">
        {loaded.isError ? (
          <Alert
            variant="destructive"
            className="absolute top-16 left-1/2 z-40 w-auto -translate-x-1/2"
          >
            <AlertDescription>{t("common.error")}</AlertDescription>
          </Alert>
        ) : null}
        <CalendarGrid
          ref={gridRef}
          initialDate={initialDate}
          stats={stats}
          selectedId={selectedId}
          categoryNames={categoryNames}
          colorOf={colorOf}
          draft={taskDrag.preview ?? draft}
          onSelect={handleSelect}
          onDraftChange={handleDraftPreview}
          onDraftCommit={handleDraftCommit}
          onDraftCancel={handleDraftCancel}
          onMove={handleMove}
          onResize={handleResize}
          onVisibleChange={handleVisibleChange}
        />
      </div>
      <aside
        ref={panelRef}
        className={cn(
          "w-80 shrink-0 overflow-y-auto border-l bg-card",
          narrow && "absolute inset-y-0 right-0 z-40 shadow-xl",
          narrow && !panelOpen && "hidden"
        )}
      >
        {narrow ? (
          <div className="flex justify-end px-2 pt-2">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("common.close")}
              onClick={() => {
                handleDraftCancel()
                setSelectedId(null)
              }}
            >
              <XIcon />
            </Button>
          </div>
        ) : null}
        {draft ? (
          <DraftPanel
            draft={draft}
            onChange={handleDraftFieldChange}
            onCancel={handleDraftCancel}
          />
        ) : (
          <StatPanel
            stat={selected}
            focusId={focusId}
            onFocusHandled={handleFocusHandled}
            onDelete={(stat) => void deleteWithUndo(stat)}
          />
        )}
      </aside>
    </div>
  )
}
