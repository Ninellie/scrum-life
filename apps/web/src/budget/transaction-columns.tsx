export const TRANSACTION_COLUMNS = [
  "w-32",
  "w-52",
  "w-52",
  "w-44",
  "w-36",
  "min-w-64",
  "w-20",
] as const

export function TransactionColgroup() {
  return (
    <colgroup>
      {TRANSACTION_COLUMNS.map((width, index) => (
        <col key={index} className={width} />
      ))}
    </colgroup>
  )
}
