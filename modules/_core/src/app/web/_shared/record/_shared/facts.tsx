import type { ReactNode } from 'react'

// What a record says of itself, in two columns: a small label and, under it, its value; a `wide` one takes both.
export function Facts({
  items,
}: {
  items: { term: string; details: ReactNode; wide?: boolean }[]
}) {
  return (
    <dl className="grid grid-cols-2 gap-3 text-sm">
      {items.map(({ term, details, wide }) => (
        <div key={term} className={`min-w-0 ${wide ? 'col-span-2' : ''}`}>
          <dt className="text-xs text-text-2">{term}</dt>
          <dd className="mt-1 wrap-anywhere text-text">{details}</dd>
        </div>
      ))}
    </dl>
  )
}
