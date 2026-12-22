import type { ComponentProps } from 'react'
import { cx } from '../../_shared/cx'
import { controlBox } from '../_shared/field-box'
import { useLooseControlCheck } from '../editing/_shared/self-saving'
import { FormsIcons } from '../forms-icons'

// docs/design/components.md, "Fields": same box as Input, chevron at the right, padding-right 32.
export function Select({ className, children, ...props }: ComponentProps<'select'>) {
  useLooseControlCheck('Select')

  return (
    <div className="relative">
      <select
        className={cx(
          controlBox,
          'h-9 w-full appearance-none pr-8 pl-3 text-body text-text pointer-coarse:h-11 pointer-coarse:text-base',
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
