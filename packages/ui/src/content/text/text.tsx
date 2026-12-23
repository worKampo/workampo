import type { ComponentProps } from 'react'
import { cx } from '../../_shared/cx'

const SIZES = { sm: 'text-sm', xs: 'text-xs' }
const TONES = { default: 'text-text-1', muted: 'text-text-2', negative: 'text-neg' }
const WEIGHTS = { normal: undefined, medium: 'font-medium' }
const ALIGNS = { start: 'text-start', center: 'text-center' }

// Body text on the token scale, so screens carry no typography classes.
export function Text({
  size = 'sm',
  tone = 'default',
  weight = 'normal',
  align = 'start',
  className,
  ...props
}: ComponentProps<'p'> & {
  size?: keyof typeof SIZES
  tone?: keyof typeof TONES
  weight?: keyof typeof WEIGHTS
  align?: keyof typeof ALIGNS
}) {
  return (
    <p
      className={cx(SIZES[size], TONES[tone], WEIGHTS[weight], ALIGNS[align], className)}
      {...props}
    />
  )
}
