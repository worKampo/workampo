import type { ComponentProps, ComponentType } from 'react'
import type { Drawer } from '../drawer'

// Ticket #453: what the drawer's new type needs before it exists. Loaded at run time, as in
// `forms/test-support/planned.test-support.ts` (a missing module fails only its `it.fails` test).
// The edit surface lives in the forms family, which overlays does not import: the loader reaches it by path.

type SaveBarLabels = { text: string; discard: string; save: string; saving: string }

// The existing drawer with what ticket #453 adds: its type, read-only and the docked save bar.
export type PlannedDrawerProps = ComponentProps<typeof Drawer> & {
  type?: 'record' | 'form'
  readOnly?: boolean
  saveBar?: {
    onSave: () => void
    onDiscard: () => void
    busy?: boolean
    labels: SaveBarLabels
  }
}

export async function loadDrawer() {
  const path = '../drawer'
  const module: { Drawer: ComponentType<PlannedDrawerProps> } = await import(
    /* @vite-ignore */ path
  )
  return module.Drawer
}

export async function loadUseEditSurface() {
  const path = '../../forms/editing/edit-surface'
  const module: {
    useEditSurface: () => { type: 'record' | 'form' | 'settings'; readOnly: boolean } | null
  } = await import(/* @vite-ignore */ path)
  return module.useEditSurface
}
