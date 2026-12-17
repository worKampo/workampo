import { createContext } from 'react'

// What a page's title row offers beside the title: its help article and its link copy.
export type TitleTools = {
  help?: { href: string; label: string; tooltip: string }
  copy?: { label: string; onCopy: () => void }
}

export const TitleToolsContext = createContext<TitleTools | undefined>(undefined)
