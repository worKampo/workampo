import type { ComponentProps } from 'react'
import { cx } from '../../_shared/cx'
import { controlBox } from '../_shared/field-box'
import { useLooseControlCheck } from '../editing/_shared/self-saving'
import { FormsIcons } from '../forms-icons'

// docs/design/components.md, "Fields": same box as Input, chevron at the right, padding-right 32. `compact`: 28 high and
// as wide as its options, for the end of a line of a list; on touch, as high as any field.
export function Select({
  compact = false,
  className,
  children,
  ...props
}: ComponentProps<'select'> & { compact?: boolean }) {
  useLooseControlCheck('Select')

  return (
    <div className="relative">
      <select
        className={cx(
          controlBox,
          'appearance-none pr-8 text-body text-text pointer-coarse:h-11 pointer-coarse:text-base',
          compact ? 'h-7 max-w-full pl-2' : 'h-9 w-full pl-3',
          className,
        )}
        {...props}
      >
        {children}
      </select>
      {FormsIcons.select}
    </div>
  )
}
