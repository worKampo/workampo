import type { ReactNode } from 'react'
import { cx } from '../_shared/cx'
import { Text } from '../content/text'
import { CardScreen } from './card-screen'

// Tinted circle and glyph by status; add `warning` here when a page needs it.
const STATUS = {
  negative: {
    tint: 'bg-neg-bg text-neg',
    glyph: (
      <>
        <path d="M12 3.5 2.8 19.5h18.4z" />
        <path d="M12 10v4.5M12 17.2v.1" />
      </>
    ),
  },
  info: {
    tint: 'bg-info-bg text-info',
    glyph: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="m15.5 8.5-2 5-5 2 2-5z" />
      </>
    ),
  },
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
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {glyph}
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
