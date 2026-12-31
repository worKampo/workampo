import type { ReactNode } from 'react'
import { BarFrame } from '../_shared/bar-frame'

// docs/design/components.md, "Bar screen": a whole page (`Page`) outside any company, with the bar and the footer of the
// card screens instead of the menu, and the column of the app shell.
export function BarScreen({
  actions,
  legal,
  children,
}: {
  // The bar's right: the account button.
  actions?: ReactNode
  // The footer text.
  legal?: ReactNode
  children: ReactNode
}) {
  return (
    <BarFrame actions={actions} legal={legal}>
      <main className="mx-auto flex w-full max-w-220 grow flex-col px-4 pt-2 pb-6 max-sm:px-3 sm:px-8 sm:pt-4 sm:pb-8">
        {children}
      </main>
    </BarFrame>
  )
}
