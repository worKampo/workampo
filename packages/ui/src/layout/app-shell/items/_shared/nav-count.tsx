export type NavCountValue = {
  value: number
  /** What it counts, read after the name of the item: «2 ask for more». */
  label: string
}

const MOST = 99

// What waits inside an item of the menu: the number at the end of its row, with its words for a screen reader. On the
// rail, where only the icon is seen, `rail` leaves the words: the item draws a dot on its icon.
export function NavCount({ count, rail = false }: { count: NavCountValue; rail?: boolean }) {
  return (
    <>
      {!rail && (
        <span
          aria-hidden="true"
          className="ms-auto flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-info-bg px-1.5 text-xs font-semibold text-info tabular-nums"
        >
          {count.value > MOST ? `${MOST}+` : count.value}
        </span>
      )}
      <span className="sr-only">, {count.label}</span>
    </>
  )
}
