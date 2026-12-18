import type { ComponentProps } from 'react'
import type { Drawer } from '../drawer'

// The drawer's props with its type, read-only flag and docked save bar (ticket #453).
type SaveBarLabels = { text: string; discard: string; save: string; saving: string }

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
  return (await import('../drawer')).Drawer
}

export async function loadUseEditSurface() {
  return (await import('../../forms/forms')).useEditSurface
}
