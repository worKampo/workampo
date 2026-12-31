import type { ComponentProps } from 'react'

// `links`: names that are links, one per line, apart enough for a finger.
const GAPS = {
  none: '',
  xs: 'gap-0.5',
  sm: 'gap-2',
  md: 'gap-4',
  lg: 'gap-6',
  links: 'gap-2 pointer-coarse:gap-6',
}

// Items one under another; it may shrink inside a row, so long names wrap instead of widening the page.
// `grow`: it takes the room its row has left.
export function Stack({
  gap = 'none',
  grow = false,
  ...props
}: ComponentProps<'div'> & { gap?: keyof typeof GAPS; grow?: boolean }) {
  return (
    <div
      className={`flex min-w-0 flex-col wrap-anywhere ${GAPS[gap]} ${grow ? 'grow' : ''}`}
      {...props}
    />
  )
}
