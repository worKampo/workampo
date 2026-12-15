import type { ReactNode } from 'react'

// The «no results» line, alone.
export function NoMatch({ children }: { children: ReactNode }) {
  return <p className="px-2.5 py-3 text-body text-text-2">{children}</p>
}
