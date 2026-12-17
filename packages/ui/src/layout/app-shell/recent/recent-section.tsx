import { Children, type ReactNode, useContext, useId } from 'react'
import { cx } from '../../../_shared/cx'
import { PlaceContext } from '../place-context'

// «Recientes», above the account in the foot: the last pages the person opened, as `RecentItem`s. With none,
// and on the rail, nothing is drawn (the shell shows only what exists). The side menu's rows are 44 px, so it
// needs less air around them than the sidebar's 32 px ones (mockup `_AppShell`).
export function RecentSection({ label, children }: { label: string; children: ReactNode }) {
  const { rail, menu } = useContext(PlaceContext)
  const heading = useId()
  if (rail || Children.toArray(children).length === 0) return null

  return (
    <section
      aria-labelledby={heading}
      className={cx('flex w-full flex-col', menu ? 'pb-1' : 'gap-0.5 pb-2')}
    >
      <h2
        id={heading}
        className={cx('w-full px-2.5 pb-1 text-xs font-medium text-text-2', menu ? 'pt-2' : 'pt-3')}
      >
        {label}
      </h2>
      {children}
    </section>
  )
}
