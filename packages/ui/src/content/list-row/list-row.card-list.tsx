import type { ComponentProps } from 'react'
import { cx } from '../../_shared/cx'

// docs/design/components.md, "Tables and card lists": a bordered card whose rows divide it.
export function CardList({ className, ...props }: ComponentProps<'ul'>) {
  return (
    <ul
      className={cx(
        'divide-y divide-muted overflow-hidden rounded-xl border border-card-border bg-surface',
        className,
      )}
      {...props}
    />
  )
}
