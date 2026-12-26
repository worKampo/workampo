import type { ComponentProps } from 'react'

const GAPS = { xs: 'gap-1', sm: 'gap-2', md: 'gap-3' }
const ALIGNS = { center: 'items-center', start: 'items-start', end: 'items-end' }
const JUSTIFY = { start: 'justify-start', between: 'justify-between', end: 'justify-end' }

// Items side by side, so a page and its pieces carry no classes of their own (the conventions check). `fixed`: inside
// another row it keeps its width, and the text beside it wraps instead (the buttons of a card).
export function Row({
  gap = 'sm',
  align = 'center',
  justify = 'start',
  wrap = false,
  fixed = false,
  ...props
}: ComponentProps<'div'> & {
  gap?: keyof typeof GAPS
  align?: keyof typeof ALIGNS
  justify?: keyof typeof JUSTIFY
  wrap?: boolean
  fixed?: boolean
}) {
  return (
    <div
      className={`flex ${GAPS[gap]} ${ALIGNS[align]} ${JUSTIFY[justify]} ${wrap ? 'flex-wrap' : ''} ${fixed ? 'shrink-0' : ''}`}
      {...props}
    />
  )
}
