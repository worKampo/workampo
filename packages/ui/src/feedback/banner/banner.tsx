import type { ComponentProps, ReactNode } from 'react'
import { cx } from '../../_shared/cx'
import { FeedbackIcons } from '../feedback-icons'

const VARIANTS = {
  negative: {
    role: 'alert',
    colors: 'border-neg-border bg-neg-bg',
    icon: 'text-neg',
    glyph: FeedbackIcons.bannerNegative,
  },
  info: {
    role: 'status',
    colors: 'border-info-border bg-info-bg',
    icon: 'text-info',
    glyph: FeedbackIcons.bannerInfo,
  },
}

// docs/design/components.md, "Banners". Negative takes tabIndex -1 so the page can focus it on a failed submit; info never takes the focus.
export function Banner({
  variant,
  action,
  className,
  children,
  ...props
}: ComponentProps<'div'> & {
  variant: keyof typeof VARIANTS
  /** A button at the end; it drops below the text when they do not fit on one line. */
  action?: ReactNode
}) {
  const tone = VARIANTS[variant]

  return (
    <div
      role={tone.role}
      tabIndex={variant === 'negative' ? -1 : undefined}
      className={cx(
        'flex gap-2 rounded-xl border px-4 py-3 text-sm text-text',
        action ? 'flex-wrap items-center' : 'items-start',
        tone.colors,
        className,
      )}
      {...props}
    >
      {tone.glyph(cx('size-4 shrink-0', !action && 'mt-0.5', tone.icon))}
      <div className="min-w-0 grow">{children}</div>
      {action && <div className="ms-auto shrink-0">{action}</div>}
    </div>
  )
}
