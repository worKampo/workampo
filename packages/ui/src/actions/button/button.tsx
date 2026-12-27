import type { ComponentProps } from 'react'
import { cx } from '../../_shared/cx'

// docs/design/components.md, "Buttons": 36 / 44 high, small 32 / 40, icon-only 32 / 44, 13 px weight 500, radius 6.
const VARIANTS = {
  // The spinner is --info (blue: it means "working"), except on ink and red, where blue does not show: there it follows the text.
  primary: 'bg-ui text-on-ui hover:bg-ui-hover aria-busy:before:border-current',
  secondary:
    'border border-border-hard text-text-1b hover:border-text hover:bg-text/7 hover:text-text aria-busy:before:border-info',
  ghost: 'text-text-1 underline underline-offset-4 aria-busy:before:border-info',
  quiet: 'hover:bg-text/10 aria-busy:before:border-info',
  subtle:
    'border border-transparent text-text-1 hover:border-border-hard hover:bg-text/7 hover:text-text aria-expanded:border-border-hard pointer-coarse:border-border aria-busy:before:border-info',
  // On an ink surface (the save bar): the page's colour as fill or as line, with its own ring, since --ui is ink too.
  inverted: 'bg-bg text-text hover:bg-bg/85 aria-busy:before:border-current',
  'inverted-secondary': 'border border-bg text-bg hover:bg-bg/15 aria-busy:before:border-current',
  danger: 'bg-neg text-on-neg aria-busy:before:border-current',
  // Red line and text, filled red on hover; the spinner follows the text colour (docs/design/components.md, "Buttons").
  'destructive-outline':
    'border border-neg-border text-neg hover:border-neg hover:bg-neg hover:text-on-neg aria-busy:before:border-current',
}

const SIZES = {
  default: 'h-9 px-4 pointer-coarse:h-11',
  // A label with a name or an email in it, which may not fit in one line: the button grows and never cuts it.
  long: 'min-h-9 px-4 py-1.5 text-center wrap-anywhere pointer-coarse:min-h-11',
  small: 'h-8 px-3 pointer-coarse:h-10',
  icon: 'size-8 shrink-0 pointer-coarse:size-11',
}

// Every button that can act sinks a little when pressed (ticket 543); not when disabled or busy, and not with reduced motion.
// The hover has no colour of its own: the secondary and the quiet button fill with a tone of ink (7 % and 10 %).
const PRESS = 'btn-press'

// A secondary icon button carries no border on a screen with a mouse: it shows on hover and while its menu is open.
// Touch has no hover, so it keeps the border (ticket 313).
const SECONDARY_ICON =
  'border border-transparent text-text-1b hover:border-border-hard hover:bg-text/7 hover:text-text aria-expanded:border-border-hard pointer-coarse:border-border-hard aria-busy:before:border-info'

type ButtonStyle = {
  variant?: keyof typeof VARIANTS | undefined
  size?: keyof typeof SIZES | undefined
}

export function buttonClassName({ variant = 'primary', size = 'default' }: ButtonStyle = {}) {
  return cx(
    'inline-flex items-center justify-center gap-2 rounded-lg text-body font-medium',
    'focus-visible:outline-2 focus-visible:outline-offset-2',
    PRESS,
    variant.startsWith('inverted') ? 'focus-visible:outline-bg' : 'focus-visible:outline-ui',
    'disabled:cursor-not-allowed disabled:bg-muted disabled:text-text-3',
    // It does nothing now, but it stays in the tab order so its tooltip can say why.
    'aria-disabled:cursor-not-allowed aria-disabled:text-text-3',
    // Busy keeps its colours and focus (fading reads as disabled) and draws a spinner in CSS (ticket 208).
    'aria-busy:cursor-progress aria-busy:before:size-4 aria-busy:before:shrink-0 aria-busy:before:animate-spin aria-busy:before:rounded-full aria-busy:before:border-2 aria-busy:before:border-e-transparent motion-reduce:aria-busy:before:animate-none',
    variant === 'secondary' && size === 'icon' ? SECONDARY_ICON : VARIANTS[variant],
    SIZES[size],
  )
}

export function Button({
  variant,
  size,
  className,
  type = 'button',
  ...props
}: ComponentProps<'button'> & ButtonStyle) {
  return (
    <button type={type} className={cx(buttonClassName({ variant, size }), className)} {...props} />
  )
}
