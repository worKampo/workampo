import type { ReactNode } from 'react'

// A read-only field: the label as a Field's, the value as plain text (no border), a dash when empty.
export function DataField({ label, children }: { label: ReactNode; children?: ReactNode }) {
  const empty = children === undefined || children === null || children === false || children === ''
  const blank = typeof children === 'string' && children.trim() === ''

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs leading-4 font-medium text-text-1">{label}</span>
      <span dir="auto" className="text-body text-text [overflow-wrap:anywhere]">
        {empty || blank ? '—' : children}
      </span>
    </div>
  )
}
