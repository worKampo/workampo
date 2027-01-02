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
  // The page's own `role` when it is not what someone waits for («Sin conexión»): `status`.
  warning: {
    role: 'alert',
    colors: 'border-warn-border bg-warn-bg text-warn-text',
    icon: 'text-warn-text',
    glyph: FeedbackIcons.bannerWarning,
  },
}

// docs/design/components.md, "Banners". Negative takes tabIndex -1 so the page can focus it on a failed submit; info never takes the focus.
export function Banner({
  variant,
  icon,
  action,
  foot,
  className,
  children,
  ...props
}: ComponentProps<'div'> & {
  variant: keyof typeof VARIANTS
  /** What it is about, instead of the variant's own icon: an email. */
  icon?: 'mail'
  /** A button at the end; it drops below the text when they do not fit on one line. */
  action?: ReactNode
  /** What is done in it, under the text: a button or a short form (ticket 829). */
  foot?: ReactNode
}) {
  const tone = VARIANTS[variant]
  const glyph = icon === 'mail' ? FeedbackIcons.bannerMail : tone.glyph

  return (
    <div
      role={tone.role}
      tabIndex={variant === 'negative' ? -1 : undefined}
      className={cx(
        'flex gap-2 rounded-xl border px-4 py-3 text-sm',
        variant !== 'warning' && 'text-text',
        action ? 'flex-wrap items-center' : 'items-start',
        tone.colors,
        className,
      )}
      {...props}
    >
      {glyph(cx('size-4 shrink-0', !action && 'mt-0.5', tone.icon))}
      <div className="min-w-0 grow">
        {children}
        {foot && <div className="mt-3">{foot}</div>}
      </div>
      {action && <div className="ms-auto shrink-0">{action}</div>}
    </div>
  )
}
