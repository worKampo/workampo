import type { ReactNode } from 'react'
import { cx } from '../_shared/cx'
import { Text } from '../content/text'
import { CardScreen } from './card-screen'

// Tinted circle and glyph by status; add `warning` here when a page needs it.
const STATUS = {
  negative: { tint: 'bg-neg-bg text-neg', glyph: 'M12 8v5M12 16h.01' },
  info: { tint: 'bg-info-bg text-info', glyph: 'M12 11v5M12 8h.01' },
}

// docs/design/components.md, "System page".
export function SystemPage({
  status = 'negative',
  title,
  body,
  code,
  reference,
  actions,
  legal,
}: {
  status?: keyof typeof STATUS
  title: ReactNode
  body: ReactNode
  code: ReactNode
  reference?: ReactNode
  actions: ReactNode
  // The footer text.
  legal?: ReactNode
}) {
  const { tint, glyph } = STATUS[status]

  return (
    <CardScreen
      title={title}
      focusTitle
      legal={legal}
      titleIcon={
        <span
          className={cx('flex size-10 shrink-0 items-center justify-center rounded-full', tint)}
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="size-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="9" />
            <path d={glyph} />
          </svg>
        </span>
      }
    >
      <Text tone="muted">{body}</Text>
      <div className="flex flex-col gap-1">
        <Text size="xs" tone="muted">
          {code}
        </Text>
        {reference}
      </div>
      <div className="flex flex-col gap-3">{actions}</div>
    </CardScreen>
  )
}
