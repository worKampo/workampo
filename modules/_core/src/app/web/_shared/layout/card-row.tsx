import type { ComponentProps } from 'react'

// A line of a `CardList` that is not a link: the room of a row and its content side by side, as the card lists
// of docs/design/components.md, "Tables and card lists".
export function CardRow(props: ComponentProps<'li'>) {
  return <li className="flex min-h-14 items-center justify-between gap-3 p-3" {...props} />
}
