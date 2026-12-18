import type { ComponentProps } from 'react'
import { Drawer } from '../drawer'

// The drawer's props, as the tests of tickets 453 and 542 name them.
export type PlannedDrawerProps = ComponentProps<typeof Drawer>

export async function loadDrawer() {
  return Drawer
}

export async function loadUseEditSurface() {
  return (await import('../../forms/forms')).useEditSurface
}
