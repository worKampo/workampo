import type { ComponentProps, ReactNode } from 'react'
import { cx } from '../../_shared/cx'

// docs/design/components.md, "Risky actions": the one line of small buttons at the end of a page or a record.
export function RiskyActions({
  label,
  className,
  children,
  ...props
}: Omit<ComponentProps<'div'>, 'role' | 'aria-label'> & { label: string; children?: ReactNode }) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset brings a border and a legend; this is a plain row
    <div
      role="group"
      aria-label={label}
      className={cx('flex flex-wrap gap-2 border-t border-border pt-3', className)}
      {...props}
    >
      {children}
    </div>
  )
}
