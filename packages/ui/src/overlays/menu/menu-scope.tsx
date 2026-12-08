import type { ReactNode } from 'react'
import { MenuScopeContext, type MenuScopeValue } from './menu-context'

export function MenuScope({ children, ...scope }: MenuScopeValue & { children: ReactNode }) {
  return <MenuScopeContext value={scope}>{children}</MenuScopeContext>
}
