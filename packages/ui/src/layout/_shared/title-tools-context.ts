import { createContext } from 'react'

// What a page's title row offers beside the title: its help article and its link copy. `datum` copies the title itself,
// when it is something to paste elsewhere: the email of who has no name.
export type TitleTools = {
  datum?: { label: string; onCopy: () => void }
  help?: { href: string; label: string; tooltip: string }
  copy?: { label: string; onCopy: () => void }
}

export const TitleToolsContext = createContext<TitleTools | undefined>(undefined)
