import { type ReactNode, useEffect, useRef } from 'react'
import { Logo } from '../brand/logo'
import { Card } from '../content/card'

// docs/design/patterns.md, "Card screens": a card on the chrome at every size, the logo in a
// header above it, at the top on phone so the keyboard does not cover it.
export function CardScreen({
  title,
  focusTitle = false,
  header,
  children,
}: {
  title: ReactNode
  // Page-level controls to the right of the logo, such as the language switch.
  header?: ReactNode
  // Moves the focus to the h1 on mount, for screens reached without a task to start (system pages).
  focusTitle?: boolean
  children: ReactNode
}) {
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (focusTitle) heading.current?.focus()
  }, [focusTitle])

  return (
    <div className="min-h-screen bg-chrome px-4 py-6 sm:py-16">
      <header className="mx-auto mb-6 flex max-w-sm flex-wrap items-center justify-between gap-3">
        <Logo />
        {header}
      </header>
      <main className="mx-auto max-w-sm">
        <Card className="flex flex-col gap-5">
          <h1
            ref={heading}
            tabIndex={focusTitle ? -1 : undefined}
            className={`text-xl font-semibold text-text${focusTitle ? ' outline-none' : ''}`}
          >
            {title}
          </h1>
          {children}
        </Card>
      </main>
    </div>
  )
}
