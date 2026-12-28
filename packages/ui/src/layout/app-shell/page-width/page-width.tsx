import { type CSSProperties, createContext, useContext, useLayoutEffect } from 'react'

// A page that needs more than 880 px (a table) asks the app shell for its width; the shell holds it.
export const PageWidthContext = createContext<(px: number | null) => void>(() => {})

// None or null: asks nothing, so the shell keeps its width (880 px, or the main table's while a secondary list, a
// drawer's, is open). A number: from --page-table up to the screen, growing with the columns past it. Leaving the
// page, or asking for another number, gives the width back; so does a page hidden behind its successor's skeleton,
// whose layout effects React undoes (the others it keeps).
export function usePageWidth(px: number | null) {
  const ask = useContext(PageWidthContext)

  useLayoutEffect(() => {
    if (px === null) return
    ask(px)

    return () => ask(null)
  }, [ask, px])
}

export function pageWidthStyle(px: number): CSSProperties {
  // The main's side padding (2rem each side from sm up) is added, so the columns get the width they ask for.
  return { maxWidth: `max(var(--page-table), calc(${px}px + 4rem))` }
}
