import { useTranslation } from "react-i18next"

import { NewTransactionRow } from "@/budget/new-transaction-row"
import { TransactionColgroup } from "@/budget/transaction-columns"
import { TransactionRow } from "@/budget/transaction-row"
import { useCategories, useTransactions } from "@/budget/use-budget"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

type TransactionsTableProps = {
  from?: string
  to?: string
  defaultDate: string
}

const HEAD = "sticky top-0 z-10 h-7 border-b bg-card px-2 text-xs"

export function TransactionsTable({ from, to, defaultDate }: TransactionsTableProps) {
  const { t } = useTranslation()
  const transactions = useTransactions(from, to)
  const categories = useCategories()

  const incomeIds = new Set(
    (categories.data ?? []).filter((category) => category.type === "income").map((c) => c.id)
  )
  const items = transactions.data?.pages.flatMap((page) => page.items ?? []) ?? []

  return (
    <div className="min-h-0 flex-1 overflow-auto rounded-xl border bg-card">
      <table className="w-full min-w-max table-fixed border-separate border-spacing-0 text-sm [&_td]:border-b">
        <TransactionColgroup />
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className={HEAD}>{t("budget.date")}</TableHead>
            <TableHead className={HEAD}>{t("budget.name")}</TableHead>
            <TableHead className={HEAD}>{t("budget.category")}</TableHead>
            <TableHead className={HEAD}>{t("budget.place")}</TableHead>
            <TableHead className={`${HEAD} text-right`}>{t("budget.amount")}</TableHead>
            <TableHead className={HEAD}>{t("budget.note")}</TableHead>
            <TableHead className={HEAD} />
          </TableRow>
          <NewTransactionRow defaultDate={defaultDate} />
        </TableHeader>
        <TableBody>
          {transactions.isPending
            ? Array.from({ length: 6 }, (_, index) => (
                <TableRow key={index} className="h-8">
                  <TableCell colSpan={7} className="p-1">
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))
            : null}
          {transactions.isSuccess && items.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                {t("budget.emptyTitle")}
              </TableCell>
            </TableRow>
          ) : null}
          {items.map((transaction) => (
            <TransactionRow
              key={transaction.id}
              transaction={transaction}
              isIncome={incomeIds.has(transaction.categoryId)}
            />
          ))}
          {transactions.hasNextPage ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={7} className="p-1 text-center">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={transactions.isFetchingNextPage}
                  onClick={() => transactions.fetchNextPage()}
                >
                  {transactions.isFetchingNextPage ? <Spinner data-icon="inline-start" /> : null}
                  {t("common.loadMore")}
                </Button>
              </TableCell>
            </TableRow>
          ) : null}
        </TableBody>
      </table>
    </div>
  )
}
