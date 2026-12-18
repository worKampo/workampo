import type { ComponentType, ReactNode } from 'react'

// Ticket #542: `RiskyActions` and `RiskyAction` (planned module `actions/risky-actions.tsx`), loaded at run time
// through a computed path so a missing module fails only the `it.fails` test that needs it.
type RiskyActionsProps = { label: string; children?: ReactNode }

type RiskyActionProps = {
  tone?: 'danger' | 'neutral'
  onClick?: () => void
  children?: ReactNode
}

type RiskyModule = {
  RiskyActions: ComponentType<RiskyActionsProps>
  RiskyAction: ComponentType<RiskyActionProps>
}

const RISKY_ACTIONS = '../risky-actions'

export async function loadRiskyActions() {
  const module: unknown = await import(/* @vite-ignore */ RISKY_ACTIONS)
  const { RiskyActions, RiskyAction } = module as Partial<RiskyModule>
  if (!RiskyActions || !RiskyAction) throw new Error('risky-actions is not built yet')
  const loaded: RiskyModule = { RiskyActions, RiskyAction }
  return loaded
}
