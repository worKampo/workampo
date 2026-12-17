import { Children, type ReactNode, useContext, useId } from 'react'
import { PlaceContext } from '../place-context'

// «Recientes», above the account in the foot: the last pages the person opened, as `RecentItem`s. With none,
// and on the rail, nothing is drawn (the shell shows only what exists).
export function RecentSection({ label, children }: { label: string; children: ReactNode }) {
  const { rail } = useContext(PlaceContext)
  const heading = useId()
  if (rail || Children.toArray(children).length === 0) return null

  return (
    <section aria-labelledby={heading} className="flex w-full flex-col gap-0.5 pb-2">
      <h2 id={heading} className="w-full px-2.5 pt-3 pb-1 text-xs font-medium text-text-2">
        {label}
      </h2>
      {children}
    </section>
  )
}
