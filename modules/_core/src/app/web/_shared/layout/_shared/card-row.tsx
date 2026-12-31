import type { ComponentProps } from 'react'

// A line of a `CardList` that is not a link: the room of a row and its content side by side, as the card lists
// of docs/design/components.md, "Tables and card lists". `linked`: a `RecordLink` with `whole` in it takes the whole
// line, all but its buttons, also those that are links. `top`: its button stays beside the first line of a text of several.
// It may take the focus, which is drawn inside: the list cuts what is out of it.
export function CardRow({
  linked = false,
  top = false,
  ...props
}: ComponentProps<'li'> & { linked?: boolean; top?: boolean }) {
  return (
    <li
      className={`flex min-h-14 ${top ? 'items-start' : 'items-center'} justify-between gap-3 p-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ui ${linked ? 'relative hover:bg-muted [&_.btn-press]:z-10 [&_button]:z-10' : ''}`}
      {...props}
    />
  )
}
