import { type ReactNode, useEffect, useRef } from 'react'
import { Logo } from '../brand/logo'
import { Card } from '../content/card'

// docs/design/components.md, "Card screen": a top bar (logo, actions), the card centred in the middle
// (safe center, so a tall card starts at the top) and a legal footer.
export function CardScreen({
  title,
  titleIcon,
  focusTitle = false,
  actions,
  legal,
  brand,
  children,
}: {
  title: ReactNode
  // Decorative element before the h1 (system pages); the caller marks it aria-hidden.
  titleIcon?: ReactNode
  // The bar's right: the language selector without a session, the account button with one.
  actions?: ReactNode
  // The footer text.
  legal?: ReactNode
  // The bar's left instead of the worKampo logo (the company on the checkout return).
  brand?: ReactNode
  // Moves the focus to the h1 on mount, for screens reached without a task to start (system pages).
  focusTitle?: boolean
  children: ReactNode
}) {
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (focusTitle) heading.current?.focus()
  }, [focusTitle])

  const h1 = (
    <h1
      ref={heading}
      tabIndex={focusTitle ? -1 : undefined}
      className={`text-xl/7 font-semibold text-text${focusTitle ? ' outline-none' : ''}`}
    >
      {title}
    </h1>
  )

  return (
    <div className="flex min-h-screen flex-col bg-chrome">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 px-4 sm:h-18 sm:px-6">
        {brand ?? <Logo />}
        {actions}
      </header>
      <main className="flex flex-1 flex-col items-center justify-center-safe px-4 pt-2 pb-6 sm:pt-4 sm:pb-8">
        <Card className="flex w-full max-w-sm flex-col gap-5 p-5">
          {titleIcon ? (
            <div className="flex items-center gap-3">
              {titleIcon}
              {h1}
            </div>
          ) : (
            h1
          )}
          {children}
        </Card>
      </main>
      <footer className="px-6 pt-4 pb-6 text-center text-xs/[18px] text-balance text-text-2">
        {legal}
      </footer>
    </div>
  )
}
