import { type ReactNode, useEffect, useRef } from 'react'
import { Logo } from '../brand/logo'
import { Card } from '../content/card'

// docs/design/components.md, "Card screen": one column centred on the chrome (safe center, so a
// tall column starts at the top): logo, card, and a 44 px slot under it that keeps its height empty.
export function CardScreen({
  title,
  titleIcon,
  focusTitle = false,
  footer,
  children,
}: {
  title: ReactNode
  // Decorative element before the h1 (system pages); the caller marks it aria-hidden.
  titleIcon?: ReactNode
  // The slot under the card, such as the language switch.
  footer?: ReactNode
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
      className={`text-2xl font-bold text-text${focusTitle ? ' outline-none' : ''}`}
    >
      {title}
    </h1>
  )

  return (
    <div className="flex min-h-screen justify-center-safe bg-chrome px-4 py-6 sm:py-8">
      <main className="flex w-full max-w-sm flex-col items-center justify-center-safe">
        <Logo />
        <Card className="mt-7 flex w-full flex-col gap-4 p-5">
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
        <div className="mt-4 flex h-11 w-full items-center justify-center">{footer}</div>
      </main>
    </div>
  )
}
