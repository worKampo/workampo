import type { ReactNode } from 'react'
import { cx } from '../../_shared/cx'
import { Text } from '../../content/text/text'
import { CardScreen } from '../card-screen/card-screen'
import { LayoutIcons } from '../layout-icons'

// Tinted circle and glyph by status; `warning` is the lock of a company the person is still in but cannot enter.
const STATUS = {
  negative: { tint: 'bg-neg-bg text-neg', glyph: LayoutIcons.negative },
  info: { tint: 'bg-info-bg text-info', glyph: LayoutIcons.info },
  warning: { tint: 'bg-warn-bg text-warn-text', glyph: LayoutIcons.lock },
}

// docs/design/components.md, "System page".
export function SystemPage({
  status = 'negative',
  title,
  body,
  code,
  reference,
  actions,
  help,
  legal,
}: {
  status?: keyof typeof STATUS
  title: ReactNode
  body: ReactNode
  // The meta line; a page with nothing to code (no error number) leaves it out.
  code?: ReactNode
  reference?: ReactNode
  actions: ReactNode
  // A hint after the actions, centred and small (what the person can ask for).
  help?: ReactNode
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
      {(code || reference) && (
        <div className="flex flex-col gap-1">
          {code && (
            <Text size="xs" tone="muted">
              {code}
            </Text>
          )}
          {reference}
        </div>
      )}
      <div className="flex flex-col gap-3">
        {actions}
        {help && (
          <Text size="xs" tone="muted" align="center">
            {help}
          </Text>
        )}
      </div>
    </CardScreen>
  )
}
