import type { ComponentProps, ComponentType } from 'react'
import type { Drawer } from '../drawer'

// The drawer's props with its type and read-only flag (ticket #453) and, in a form, the docked save bar from the
// first change (ticket #542): «Cancelar» asks through the drawer's own question. A record never shows a bar.
export type PlannedDrawerProps = Omit<ComponentProps<typeof Drawer>, 'saveBar'> & {
  type?: 'record' | 'form'
  readOnly?: boolean
  saveBar?: {
    onSave: () => void
    busy?: boolean
    labels: { text: string; cancel: string; save: string; saving: string }
  }
}

const DRAWER = '../drawer'

export async function loadDrawer() {
  const module: unknown = await import(/* @vite-ignore */ DRAWER)
  const { Drawer: Loaded } = module as { Drawer?: ComponentType<PlannedDrawerProps> }
  if (!Loaded) throw new Error('drawer is not built yet')
  return Loaded
}

export async function loadUseEditSurface() {
  return (await import('../../forms/forms')).useEditSurface
}
