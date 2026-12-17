import type { ReactNode } from 'react'
import { type TitleTools, TitleToolsContext } from '../title-tools-context'

export function TitleToolsProvider({
  value,
  children,
}: {
  value: TitleTools
  children: ReactNode
}) {
  return <TitleToolsContext.Provider value={value}>{children}</TitleToolsContext.Provider>
}
