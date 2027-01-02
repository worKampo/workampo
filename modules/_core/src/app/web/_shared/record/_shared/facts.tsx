import type { ReactNode } from 'react'

const COLUMNS = { 2: 'grid-cols-2', 3: 'grid-cols-3' }

// What a record says of itself, in two columns or three short ones: a small label and, under it, its value; a `wide` one
// takes two.
export function Facts({
  items,
  columns = 2,
}: {
  items: { term: string; details: ReactNode; wide?: boolean }[]
  columns?: keyof typeof COLUMNS
}) {
  return (
    <dl className={`grid ${COLUMNS[columns]} gap-3 text-sm`}>
      {items.map(({ term, details, wide }) => (
        <div key={term} className={`min-w-0 ${wide ? 'col-span-2' : ''}`}>
          <dt className="text-xs text-text-2">{term}</dt>
          <dd className="mt-1 wrap-anywhere text-text">{details}</dd>
        </div>
      ))}
    </dl>
  )
}
