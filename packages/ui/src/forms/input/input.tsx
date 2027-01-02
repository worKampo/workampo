import type { ComponentProps } from 'react'
import { cx } from '../../_shared/cx'
import { controlBox, readOnlyInput } from '../_shared/field-box'
import { useLooseControlCheck } from '../editing/_shared/self-saving'

// docs/design/components.md, "Fields": 16 px text on touch so iOS does not zoom. `short`: a figure, no wider than it needs.
export function Input({
  short = false,
  className,
  ...props
}: ComponentProps<'input'> & { short?: boolean }) {
  useLooseControlCheck('Input')

  return (
    <input
      className={cx(
        controlBox,
        readOnlyInput,
        short && 'max-w-36',
        'h-9 w-full px-3 text-body text-text pointer-coarse:h-11 pointer-coarse:text-base',
        className,
      )}
      {...props}
    />
  )
}
