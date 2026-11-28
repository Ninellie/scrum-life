export const TRANSACTION_COLUMNS = [
  "w-32",
  "w-52",
  "w-56",
  "w-48",
  "w-32",
  "min-w-72",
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
