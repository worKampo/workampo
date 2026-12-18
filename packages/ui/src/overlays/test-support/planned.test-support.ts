import type { ComponentProps } from 'react'
import type { Drawer } from '../drawer'

// The drawer's props with its type and read-only flag (ticket #453); a record has no save bar (ticket #542).
export type PlannedDrawerProps = ComponentProps<typeof Drawer> & {
  type?: 'record' | 'form'
  readOnly?: boolean
}

export async function loadDrawer() {
  return (await import('../drawer')).Drawer
}

export async function loadUseEditSurface() {
  return (await import('../../forms/forms')).useEditSurface
}
