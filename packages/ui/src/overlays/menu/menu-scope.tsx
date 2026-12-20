import type { ReactNode } from 'react'
import { MenuScopeContext, type MenuScopeValue } from '../../_shared/menu-scope'

export function MenuScope({ children, ...scope }: MenuScopeValue & { children: ReactNode }) {
  return <MenuScopeContext value={scope}>{children}</MenuScopeContext>
}
