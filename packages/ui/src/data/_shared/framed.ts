import { cx } from '../../_shared/cx'

// The frame the Filters and the views buttons share: the button and, behind a thin line, its ×. With something on it
// has a line and a ground; with nothing, on a screen with a mouse, its border shows only on hover and while open.
export const framedClass = (on: boolean) =>
  cx(
    'inline-flex h-9 max-w-full items-stretch rounded-lg border has-aria-expanded:border-border-hard pointer-coarse:h-11',
    on
      ? 'border-field-line bg-surface'
      : 'border-transparent hover:border-border-hard pointer-coarse:border-border-hard',
  )

const INNER =
  'btn-press inline-flex items-center justify-center text-text-1b hover:bg-text/7 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui'

export const framedMainClass = cx(INNER, 'min-w-8 gap-1.5 rounded-md px-2 pointer-coarse:min-w-11')

export const framedClearClass = cx(
  INNER,
  'w-8 shrink-0 rounded-e-md border-s border-border pointer-coarse:w-11',
)
