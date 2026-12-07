import type { ComponentProps } from 'react'
import { cx } from '../_shared/cx'
import { controlBox } from './field-box'

// docs/design/components.md, "Fields": same box as Input, chevron at the right, padding-right 32.
export function Select({ className, children, ...props }: ComponentProps<'select'>) {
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
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-text-2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m4 6 4 4 4-4" />
      </svg>
    </div>
  )
}
