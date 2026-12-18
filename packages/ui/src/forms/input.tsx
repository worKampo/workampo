import type { ComponentProps } from 'react'
import { cx } from '../_shared/cx'
import { useLooseControlCheck } from './editing/self-saving'
import { controlBox, readOnlyInput } from './field-box'

// docs/design/components.md, "Fields": 16 px text on touch so iOS does not zoom.
export function Input({ className, ...props }: ComponentProps<'input'>) {
  useLooseControlCheck('Input')

  return (
    <input
      className={cx(
        controlBox,
        readOnlyInput,
        'h-9 w-full px-3 text-body text-text pointer-coarse:h-11 pointer-coarse:text-base',
        className,
      )}
      {...props}
    />
  )
}
