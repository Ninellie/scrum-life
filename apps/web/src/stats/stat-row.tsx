import { memo, useState } from "react"
import { CheckIcon, RotateCcwIcon, Trash2Icon, XIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { CommitInput } from "@/budget/cell-input"
import { collectMessages, fieldInvalid } from "@/budget/error-messages"
import { RowError } from "@/budget/row-error"
import { DatePicker } from "@/components/date-picker"
import { Button } from "@/components/ui/button"
import { TableCell, TableRow } from "@/components/ui/table"
import { StatCategoryPicker } from "@/stats/stat-category-picker"
import { usePointsOf, useStatEditor } from "@/stats/stat-editor"
import { useStatFormat } from "@/stats/stat-format"
import { datePart, durationUntil, isNextDay, timePart, withDate, withTime } from "@/stats/stat-time"
import { TimeInput } from "@/stats/time-input"
import { useDeleteStat, type Stat } from "@/stats/use-stats"
import { cn } from "@/lib/utils"

function StatRowView({ stat }: { stat: Stat }) {
  const { t } = useTranslation()
  const format = useStatFormat()
  const pointsOf = usePointsOf()
  const editor = useStatEditor(stat)
  const remove = useDeleteStat()
  const [isConfirming, setIsConfirming] = useState(false)

  const view = editor.stat
  const points = pointsOf(view)
  const messages = [...collectMessages(editor.error), ...collectMessages(remove.error)]

  return (
    <TableRow className="group/tr h-9">
      <TableCell className="p-0.5">
        <CommitInput
          maxLength={200}
          placeholder="—"
          aria-label={t("stats.name")}
          aria-invalid={fieldInvalid(editor.error, "name")}
          value={view.name ?? ""}
          onCommit={(name) => editor.edit({ name: name.trim() ? name : null })}
        />
      </TableCell>
      <TableCell className="p-0.5">
        <StatCategoryPicker
          variant="ghost"
          size="xs"
          value={view.categoryId ?? null}
          invalid={fieldInvalid(editor.error, "categoryId")}
          onChange={(categoryId) => editor.edit({ categoryId })}
        />
      </TableCell>
      <TableCell className="p-0.5">
        <DatePicker
          hideIcon
          variant="ghost"
          size="xs"
          aria-label={t("stats.date")}
          value={datePart(view.startAt!)}
          invalid={fieldInvalid(editor.error, "startAt")}
          onChange={(date) => editor.edit({ startAt: withDate(view.startAt!, date) })}
        />
      </TableCell>
      <TableCell className="p-0.5">
        <TimeInput
          aria-label={t("stats.start")}
          value={timePart(view.startAt!)}
          onCommit={(time) => editor.edit({ startAt: withTime(view.startAt!, time) })}
        />
      </TableCell>
      <TableCell className="p-0.5">
        <div className="flex items-center gap-1">
          <TimeInput
            aria-label={t("stats.end")}
            value={timePart(view.endAt)}
            onCommit={(time) =>
              editor.edit({
                durationMinutes: durationUntil(view.startAt!, time),
              })
            }
          />
          {isNextDay(view.startAt!, view.durationMinutes!) ? (
            <span className="shrink-0 pr-1 text-xs text-muted-foreground">
              {t("stats.nextDay")}
            </span>
          ) : null}
        </div>
      </TableCell>
      <TableCell className="px-2 py-0.5 text-sm text-muted-foreground tabular-nums">
        {format.duration(view.durationMinutes!)}
      </TableCell>
      <TableCell
        className={cn(
          "px-2 py-0.5 text-right text-sm font-medium tabular-nums",
          points < 0 && "text-destructive"
        )}
      >
        {format.points(points)}
      </TableCell>
      <TableCell className="p-0.5">
        <CommitInput
          maxLength={500}
          placeholder="—"
          aria-label={t("stats.description")}
          aria-invalid={fieldInvalid(editor.error, "description")}
          value={view.description ?? ""}
          onCommit={(description) =>
            editor.edit({
              description: description.trim() ? description : null,
            })
          }
        />
      </TableCell>
      <TableCell className="p-0.5">
        <div className="flex items-center justify-end gap-0.5">
          <RowError messages={messages} />
          {editor.error ? (
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={t("stats.retry")}
              title={t("stats.retry")}
              onClick={editor.retry}
            >
              <RotateCcwIcon />
            </Button>
          ) : null}
          {isConfirming ? (
            <>
              <Button
                variant="destructive"
                size="icon-xs"
                aria-label={t("common.delete")}
                disabled={remove.isPending}
                onClick={() => remove.mutate(stat.id!)}
              >
                <CheckIcon />
              </Button>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={t("common.cancel")}
                onClick={() => setIsConfirming(false)}
              >
                <XIcon />
              </Button>
            </>
          ) : (
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={t("common.delete")}
              className="transition-opacity group-hover/tr:opacity-100 focus-visible:opacity-100 [@media(hover:hover)]:opacity-0"
              onClick={() => setIsConfirming(true)}
            >
              <Trash2Icon />
            </Button>
          )}
        </div>
      </TableCell>
    </TableRow>
  )
}

export const StatRow = memo(StatRowView)
