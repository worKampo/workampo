import type { ComponentProps } from 'react'

// A line of a `CardList` that is not a link: the room of a row and its content side by side, as the card lists
// of docs/design/components.md, "Tables and card lists". `linked`: a `RecordLink` with `whole` in it takes the whole
// line, all but its buttons. It may take the focus, which is drawn inside: the list cuts what is out of it.
export function CardRow({ linked = false, ...props }: ComponentProps<'li'> & { linked?: boolean }) {
  return (
    <li
      className={`flex min-h-14 items-center justify-between gap-3 p-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ui ${linked ? 'relative hover:bg-muted [&_button]:z-10' : ''}`}
      {...props}
    />
  )
}
