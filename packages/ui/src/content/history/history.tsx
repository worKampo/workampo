import type { ReactNode } from 'react'
import { Card } from '../card/card'

export type HistoryItem = {
  id: string
  text: ReactNode
  // A `<time>`: always at the right, in tabular figures.
  when: ReactNode
  // Who did it, with the avatar first when it is a person.
  by?: ReactNode
}

// docs/design/components.md, "History": what happened to a record, a dot on a vertical line for each. Who has none to show
// says so in its own words. It brings its own panel, so no consumer can leave the line on a grey background.
export function History({ label, items }: { label: string; items: HistoryItem[] }) {
  return (
    <Card>
      <ul aria-label={label} className="flex flex-col">
        {items.map(({ id, text, when, by }) => (
          <li key={id} className="group/entry relative ps-6 pb-4 last:pb-0">
            <span
              aria-hidden="true"
              className="absolute start-1.25 top-3.5 -bottom-1 w-0.5 bg-border group-last/entry:hidden"
            />
            <span
              aria-hidden="true"
              className="absolute start-0 top-1 size-3 rounded-full border-2 border-surface bg-text-3 ring-1 ring-border"
            />
            <div className="flex items-baseline gap-3 text-body text-text">
              <span className="min-w-0 flex-1 wrap-anywhere">{text}</span>
              <span className="shrink-0 text-xs whitespace-nowrap text-text-2 tabular-nums">
                {when}
              </span>
            </div>
            {by && (
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-text-2">
                {by}
              </div>
            )}
          </li>
        ))}
      </ul>
    </Card>
  )
}
