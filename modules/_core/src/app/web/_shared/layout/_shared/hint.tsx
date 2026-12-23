import { Tooltip } from '@workampo/ui/overlays'
import type { ReactNode } from 'react'

// A text with more to say in a tooltip (the exact date, the units behind «+2»). It takes the focus, so the tooltip
// also opens by keyboard, and with a press on touch.
export function Hint({ content, children }: { content: ReactNode; children: ReactNode }) {
  return (
    <Tooltip content={content} openOnPress>
      <span
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the tooltip opens on focus, and only here is its text.
        tabIndex={0}
        className="rounded-sm tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui"
      >
        {children}
      </span>
    </Tooltip>
  )
}
