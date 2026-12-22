import type { ReactNode } from 'react'

// The «no results» line, alone. A status region mounted with the search box, so a screen reader hears it
// appear while the focus stays in the box.
export function NoMatch({ show, children }: { show: boolean; children: ReactNode }) {
  return (
    <p role="status" className={show ? 'px-2.5 py-3 text-body text-text-2' : 'sr-only'}>
      {show ? children : null}
    </p>
  )
}
