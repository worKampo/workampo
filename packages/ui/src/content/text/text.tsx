import type { ComponentProps } from 'react'
import { cx } from '../../_shared/cx'

// A link brings its own size, `sm`: inside small text it takes the text's.
const SIZES = { sm: 'text-sm', xs: 'text-xs [&_a]:text-xs' }
const TONES = { default: 'text-text-1', muted: 'text-text-2', negative: 'text-neg' }
const WEIGHTS = { normal: undefined, medium: 'font-medium' }
const ALIGNS = { start: 'text-start', center: 'text-center', end: 'text-end' }

// Body text on the token scale, so screens carry no typography classes. `as="div"` when it holds blocks, which a
// paragraph may not.
export function Text({
  as: Tag = 'p',
  size = 'sm',
  tone = 'default',
  weight = 'normal',
  align = 'start',
  className,
  ...props
}: Omit<ComponentProps<'p'>, 'ref'> & {
  as?: 'p' | 'div'
  size?: keyof typeof SIZES
  tone?: keyof typeof TONES
  weight?: keyof typeof WEIGHTS
  align?: keyof typeof ALIGNS
}) {
  return (
    <Tag
      className={cx(SIZES[size], TONES[tone], WEIGHTS[weight], ALIGNS[align], className)}
      {...props}
    />
  )
}
