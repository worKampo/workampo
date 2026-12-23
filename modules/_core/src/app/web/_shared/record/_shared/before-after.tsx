import type { ReactNode } from 'react'
import { RecordIcons } from './record-icons'

// A line of a `CardList`: something that changed, with its value before, dimmed, and after. Without `before` there was
// none, so only the new one is drawn.
export function BeforeAfter({
  field,
  before,
  after,
  becomes,
}: {
  field: string
  before?: ReactNode
  after: ReactNode
  // What the arrow says: «pasa a».
  becomes: string
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5 p-3">
      <span className="text-xs text-text-2">{field}</span>
      <span className="flex flex-wrap items-center gap-2 wrap-anywhere text-text">
        {before !== undefined && (
          <>
            <span className="inline-flex min-w-0 items-center opacity-70">{before}</span>
            {RecordIcons.becomes(becomes)}
          </>
        )}
        {after}
      </span>
    </li>
  )
}
