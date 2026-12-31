import type { ComponentProps, ReactNode } from 'react'
import { cx } from '../../_shared/cx'
import { DeferredTooltip } from '../../overlays/deferred-tooltip/deferred-tooltip'

// docs/design/components.md, "Pill link": a quiet link that says a fact of the person, with its icon, such as their
// role under the greeting of a home; `tip` says where it goes. On touch the area that answers is taller than the pill.
// Routers wrap it.
export function PillLink({
  icon,
  tip,
  className,
  children,
  ...props
}: ComponentProps<'a'> & { icon: ReactNode; tip: string }) {
  return (
    <DeferredTooltip content={tip}>
      <a
        className={cx(
          'relative inline-flex max-w-full items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs/4.5 text-text-1 no-underline hover:border-border-hard hover:text-text',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui pointer-coarse:after:absolute pointer-coarse:after:-inset-2.5',
          className,
        )}
        {...props}
      >
        <span className="shrink-0 text-text-2">{icon}</span>
        <span className="min-w-0 wrap-anywhere">{children}</span>
      </a>
    </DeferredTooltip>
  )
}
