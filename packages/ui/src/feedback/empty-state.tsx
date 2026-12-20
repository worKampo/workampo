import type { ReactNode } from 'react'
import { cx } from '../_shared/cx'

// docs/design/components.md, "Empty state": a dashed card with the context's icon in a soft circle, a title, one
// paragraph and one action. `fills`: it is the whole content of the page, so it takes the content area's height and
// centres in it (docs/design/patterns.md, "State that fills the content area"); otherwise it keeps its place.
export function EmptyState({
  icon,
  title,
  fills = false,
  action,
  children,
}: {
  icon: ReactNode
  title: ReactNode
  fills?: boolean
  action?: ReactNode
  children: ReactNode
}) {
  const card = (
    <div
      data-slot="empty-state"
      className="flex w-full flex-col items-center gap-3 rounded-lg border border-dashed border-border-hard bg-surface px-4 py-14 text-center"
    >
      <span
        aria-hidden="true"
        className="flex size-12 items-center justify-center rounded-full bg-muted text-text-2"
      >
        {icon}
      </span>
      <h2 className="text-lg font-semibold text-text">{title}</h2>
      <p className="max-w-sm text-text-2">{children}</p>
      {action && <div className="flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  )

  return fills ? (
    <div className={cx('flex min-h-96 grow items-center-safe justify-center')}>{card}</div>
  ) : (
    card
  )
}
