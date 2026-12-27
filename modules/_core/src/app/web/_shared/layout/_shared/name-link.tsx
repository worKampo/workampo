import type { ReactNode } from 'react'

const WEIGHTS = { normal: 'font-normal', medium: 'font-medium', semibold: 'font-semibold' }

// A record's name as a link that opens its drawer: the address has the drawer's param, so it is copyable and
// a middle click opens it in a tab; a plain click opens the drawer without leaving the list. With no `href` there is
// no record to open (the company's own row of a tree): the same name, as text.
export function NameLink({
  href,
  onOpen,
  muted = false,
  weight = 'semibold',
  wrap = false,
  underline = false,
  whole = false,
  children,
}: {
  href?: string
  onOpen?: () => void
  // A record that is off: its name stands back (weight 500, `--text-3`).
  muted?: boolean
  // Lighter when it is not the row's name: what was done, in a history.
  weight?: keyof typeof WEIGHTS
  // In as many lines as it needs, with a finger's room over its row; else it ends in an ellipsis.
  wrap?: boolean
  // Only where its row or card is not pressed: in one that opens the same, the row's hover says it.
  underline?: boolean
  // It takes all of the `CardRow linked` it is in, whose hover already says it.
  whole?: boolean
  children: ReactNode
}) {
  const look = muted ? 'font-medium text-text-3' : `${WEIGHTS[weight]} text-text`
  if (href === undefined)
    return (
      <span className={`min-w-0 ${wrap ? 'wrap-anywhere' : 'truncate'} ${look}`}>{children}</span>
    )

  return (
    <a
      href={href}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
        event.preventDefault()
        onOpen?.()
      }}
      className={`min-w-0 ${wrap ? 'wrap-anywhere pointer-coarse:-my-3 pointer-coarse:py-3' : 'truncate'} ${underline ? 'hover:underline' : ''} ${whole ? 'after:absolute after:inset-0' : ''} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui ${look}`}
    >
      {children}
    </a>
  )
}
