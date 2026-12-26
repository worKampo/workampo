import type { ReactNode } from 'react'

const TONES = {
  plain: 'bg-muted text-text-1',
  info: 'bg-info-bg text-info',
  warn: 'bg-warn-bg text-warn-text',
  positive: 'bg-pos-bg text-pos',
  negative: 'bg-neg-bg text-neg',
}

// A small pill that names a kind or a state with its text, never only its colour; `icon`, or a `dot` of the
// text's colour, goes before the text and is decorative; `spoken` is read before the text, for a sign that says little.
export function Badge({
  tone = 'plain',
  icon,
  dot = false,
  spoken,
  children,
}: {
  tone?: keyof typeof TONES
  icon?: ReactNode
  dot?: boolean
  spoken?: string
  children: ReactNode
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${TONES[tone]}`}
    >
      {dot && <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />}
      {icon}
      {spoken && <span className="sr-only">{spoken} </span>}
      {children}
    </span>
  )
}
