import { useEffect, useRef, type RefObject } from "react"
import { useTranslation } from "react-i18next"

import { TransactionColgroup } from "@/budget/transaction-columns"
import { TransactionRow } from "@/budget/transaction-row"
import type { Transaction } from "@/budget/use-budget"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Skeleton } from "@/components/ui/skeleton"
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

const HEAD = "sticky top-0 z-10 h-8 border-b bg-card px-2 text-xs font-medium text-muted-foreground"

type TransactionsTableProps = {
  rows: Transaction[]
  isPending: boolean
  isError: boolean
  hasMore: boolean
  isFetchingMore: boolean
  onLoadMore: () => void
}

type RowsSentinelProps = {
  root: RefObject<HTMLDivElement | null>
  onVisible: () => void
}

export function RowsSentinel({ root, onVisible }: RowsSentinelProps) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const node = ref.current
    if (!node) {
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          onVisible()
        }
      },
      { root: root.current, rootMargin: "400px" }
    )
    observer.observe(node)

    return () => observer.disconnect()
  }, [onVisible, root])

  return <div ref={ref} className="h-px w-full" />
}

export function TransactionsTable({
  rows,
  isPending,
  isError,
  hasMore,
  isFetchingMore,
  onLoadMore,
}: TransactionsTableProps) {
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
        <TransactionColgroup />
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className={`${HEAD} text-right`}>{t("budget.amount")}</TableHead>
            <TableHead className={HEAD}>{t("budget.name")}</TableHead>
            <TableHead className={HEAD}>{t("budget.category")}</TableHead>
            <TableHead className={HEAD}>{t("budget.place")}</TableHead>
            <TableHead className={HEAD}>{t("budget.date")}</TableHead>
            <TableHead className={HEAD}>{t("budget.note")}</TableHead>
            <TableHead className={HEAD} />
          </TableRow>
        </TableHeader>
        <TableBody>
          {isPending
            ? Array.from({ length: 8 }, (_, index) => (
                <TableRow key={index} className="h-9">
                  <TableCell colSpan={7} className="p-1">
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))
            : null}
          {!isPending && !isError && rows.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                {t("budget.emptyTitle")}
              </TableCell>
            </TableRow>
          ) : null}
          {rows.map((transaction) => (
            <TransactionRow key={transaction.id} transaction={transaction} />
          ))}
        </TableBody>
      </table>
      {hasMore && !isFetchingMore ? <RowsSentinel root={scrollRef} onVisible={onLoadMore} /> : null}
    </div>
  )
}
