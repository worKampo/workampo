import { type ReactNode, useEffect, useRef } from 'react'
import { cx } from '../../_shared/cx'
import { Card } from '../../content/card/card'
import { Text } from '../../content/text/text'
import { LayoutIcons } from '../layout-icons'

// Tinted circle and glyph by status: the lock in amber for a page the role does not use, the compass in blue for a record that is not there.
const STATUS = {
  warning: { tint: 'bg-warn-bg text-warn-text', glyph: LayoutIcons.lock },
  info: { tint: 'bg-info-bg text-info', glyph: LayoutIcons.info },
}

// docs/design/components.md, "Error block": what a system page says, but inside the app: it takes the
// content area (or a drawer's body) and the menu stays around it. `level` is the heading's: h1 for a page, h2 in a drawer.
export function ErrorBlock({
  status,
  title,
  body,
  code,
  actions,
  level = 'h1',
  focusTitle = false,
  framed = false,
}: {
  status: keyof typeof STATUS
  title: ReactNode
  body: ReactNode
  code: ReactNode
  actions?: ReactNode
  level?: 'h1' | 'h2'
  // Moves the focus to the heading on mount: a page reached with no task to start. A drawer keeps its own focus.
  focusTitle?: boolean
  // A page: the block is a card centred in the content area with its action at full width, as the card screens. Inside a drawer it is plain.
  framed?: boolean
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  const { tint, glyph } = STATUS[status]
  const Heading = level

  useEffect(() => {
    if (focusTitle) heading.current?.focus()
  }, [focusTitle])

  const content = (
    <>
      <div className="flex items-center gap-3">
        <span
          className={cx('flex size-10 shrink-0 items-center justify-center rounded-full', tint)}
        >
          {glyph}
        </span>
        <Heading
          ref={heading}
          dir="auto"
          tabIndex={focusTitle ? -1 : undefined}
          className={cx(
            'min-w-0 text-xl/7 font-semibold wrap-anywhere text-text',
            focusTitle && 'outline-none',
          )}
        >
          {title}
        </Heading>
      </div>
      <Text tone="muted" className="wrap-anywhere">
        {body}
      </Text>
      <Text size="xs" tone="muted">
        {code}
      </Text>
      {actions && (
        <div className={cx(framed && 'flex flex-col *:w-full *:justify-center')}>{actions}</div>
      )}
    </>
  )

  return framed ? (
    <div className="flex min-h-96 grow items-center-safe justify-center">
      <Card className="flex w-full max-w-sm flex-col gap-5 p-5">{content}</Card>
    </div>
  ) : (
    <div className="flex max-w-lg flex-col items-start gap-4">{content}</div>
  )
}
