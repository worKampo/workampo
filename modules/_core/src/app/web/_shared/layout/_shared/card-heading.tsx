import type { ReactNode } from 'react'

// What happened, under the title of a card screen that names who it is about (docs/design/components.md, "Card screen").
export function CardHeading({ children }: { children: ReactNode }) {
  return <h2 className="text-base font-semibold wrap-anywhere text-text">{children}</h2>
}
