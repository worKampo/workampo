import type { ReactNode } from 'react'
import { cx } from '../_shared/cx'
import { Text } from '../content/text'
import { CardScreen } from './card-screen'
import { LayoutIcons } from './layout-icons'

// Tinted circle and glyph by status; add `warning` here (and its glyph in layout-icons.tsx) when a page needs it.
const STATUS = {
  negative: { tint: 'bg-neg-bg text-neg', glyph: LayoutIcons.negative },
  info: { tint: 'bg-info-bg text-info', glyph: LayoutIcons.info },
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
          {glyph}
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
