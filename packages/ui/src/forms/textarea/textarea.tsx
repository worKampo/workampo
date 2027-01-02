import type { ComponentProps } from 'react'
import { cx } from '../../_shared/cx'
import { controlBox } from '../_shared/field-box'
import { useLooseControlCheck } from '../editing/_shared/self-saving'

// docs/design/components.md, "Fields": a text of several lines, that the person may make taller. Same box as Input.
export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  useLooseControlCheck('Textarea')

  return (
    <textarea
      className={cx(
        controlBox,
        'min-h-22 w-full resize-y px-3 py-2 text-body/normal text-text pointer-coarse:text-base/normal',
        className,
      )}
      {...props}
    />
  )
}
