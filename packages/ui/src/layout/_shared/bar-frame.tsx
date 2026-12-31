import type { ReactNode } from 'react'
import { Logo } from '../../brand/logo/logo'

// What surrounds a screen with no menu: the top bar (logo or `brand`, and `actions` at the right), the screen's own
// `main` and the legal footer.
export function BarFrame({
  brand,
  actions,
  legal,
  children,
}: {
  brand?: ReactNode
  actions?: ReactNode
  legal?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="flex min-h-screen flex-col bg-chrome">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 px-4 sm:h-18 sm:px-6">
        {brand ?? <Logo />}
        {actions}
      </header>
      {children}
      <footer className="px-6 pt-4 pb-6 text-center text-xs/[18px] text-balance text-text-2">
        {legal}
      </footer>
    </div>
  )
}
