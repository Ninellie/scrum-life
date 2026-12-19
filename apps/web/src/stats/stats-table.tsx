import { useRef } from "react"
import { useTranslation } from "react-i18next"

import { RowsSentinel } from "@/budget/transactions-table"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Skeleton } from "@/components/ui/skeleton"
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { StatRow } from "@/stats/stat-row"
import type { Stat } from "@/stats/use-stats"

const HEAD = "sticky top-0 z-10 h-8 border-b bg-card px-2 text-xs font-medium text-muted-foreground"
const COLUMNS = [
  "w-52",
  "w-44",
  "w-32",
  "w-20",
  "w-32",
  "w-24",
  "w-20",
  "min-w-64",
  "w-20",
] as const

type StatsTableProps = {
  rows: Stat[]
  isPending: boolean
  isError: boolean
  hasMore: boolean
  isFetchingMore: boolean
  onLoadMore: () => void
}

export function StatsTable({
  rows,
  isPending,
  isError,
  hasMore,
  isFetchingMore,
  onLoadMore,
}: StatsTableProps) {
  const { t } = useTranslation()
  const scrollRef = useRef<HTMLDivElement>(null)

  return (
    <div
      ref={scrollRef}
      className="min-h-96 flex-1 basis-0 overflow-auto rounded-xl border bg-card"
    >
      {isError ? (
        <Alert variant="destructive" className="m-3 w-auto">
          <AlertDescription>{t("common.error")}</AlertDescription>
        </Alert>
      ) : null}
      <table className="w-full min-w-max table-fixed border-separate border-spacing-0 text-sm [&_td]:border-b">
        <colgroup>
          {COLUMNS.map((width, index) => (
            <col key={index} className={width} />
          ))}
        </colgroup>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className={HEAD}>{t("stats.name")}</TableHead>
            <TableHead className={HEAD}>{t("stats.category.label")}</TableHead>
            <TableHead className={HEAD}>{t("stats.date")}</TableHead>
            <TableHead className={HEAD}>{t("stats.start")}</TableHead>
            <TableHead className={HEAD}>{t("stats.end")}</TableHead>
            <TableHead className={HEAD}>{t("stats.duration.label")}</TableHead>
            <TableHead className={`${HEAD} text-right`}>{t("stats.points")}</TableHead>
            <TableHead className={HEAD}>{t("stats.description")}</TableHead>
            <TableHead className={HEAD} />
          </TableRow>
        </TableHeader>
        <TableBody>
          {isPending
            ? Array.from({ length: 8 }, (_, index) => (
                <TableRow key={index} className="h-9">
                  <TableCell colSpan={COLUMNS.length} className="p-1">
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))
            : null}
          {!isPending && !isError && rows.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell
                colSpan={COLUMNS.length}
                className="h-24 text-center text-muted-foreground"
              >
                {t("stats.emptyTitle")}
              </TableCell>
            </TableRow>
          ) : null}
          {rows.map((stat) => (
            <StatRow key={stat.id} stat={stat} />
          ))}
        </TableBody>
      </table>
      {hasMore && !isFetchingMore ? <RowsSentinel root={scrollRef} onVisible={onLoadMore} /> : null}
    </div>
  )
}
