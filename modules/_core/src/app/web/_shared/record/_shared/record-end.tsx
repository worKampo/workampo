import type { ReactNode } from 'react'

// The last of a record: what can be done with it, under a line and at the end of the row.
export function RecordEnd({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">{children}</div>
  )
}
