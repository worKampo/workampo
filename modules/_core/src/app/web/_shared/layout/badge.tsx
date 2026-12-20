import type { ReactNode } from 'react'

const TONES = { plain: 'bg-muted text-text-1', warn: 'bg-warn-bg text-warn-text' }

// A small pill that names a kind or a state with its text, never only its colour; `icon` goes before the text
// and is decorative.
export function Badge({
  tone = 'plain',
  icon,
  children,
}: {
  tone?: keyof typeof TONES
  icon?: ReactNode
  children: ReactNode
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${TONES[tone]}`}
    >
      {icon}
      {children}
    </span>
  )
}
