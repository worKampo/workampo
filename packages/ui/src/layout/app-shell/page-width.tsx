import { type CSSProperties, createContext, useContext, useEffect } from 'react'

// A page that needs more than 880 px (a table) asks the app shell for its width; the shell holds it.
export const PageWidthContext = createContext<(px: number | null) => void>(() => {})

// None or null: the shell keeps its 880 px. A number: from --page-table up to the screen, growing with the
// columns past it. Leaving the page gives the width back.
export function usePageWidth(px: number | null) {
  const ask = useContext(PageWidthContext)

  useEffect(() => {
    ask(px)

    return () => ask(null)
  }, [ask, px])
}

export function pageWidthStyle(px: number): CSSProperties {
  // The main's side padding (2rem each side from sm up) is added, so the columns get the width they ask for.
  return { maxWidth: `max(var(--page-table), calc(${px}px + 4rem))` }
}
