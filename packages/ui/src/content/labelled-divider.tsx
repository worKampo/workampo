import type { ReactNode } from 'react'

// A rule with a short word in the middle, such as «o» between two ways to sign in.
export function LabelledDivider({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 text-body text-text-2">
      <span aria-hidden="true" className="h-px flex-1 bg-border" />
      {children}
      <span aria-hidden="true" className="h-px flex-1 bg-border" />
    </div>
  )
}
