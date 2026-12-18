import type { ComponentType, ReactNode } from 'react'

// Ticket #453: the pieces the first wave tests before they exist. Each loader imports its module at run
// time, so a missing module fails only the `it.fails` test that needs it (a static import would stop the
// whole file, and the type checker would reject it). The shapes below are the contract the tests rely on.
// When the implementer has built a piece, it turns its loader into a plain import here and keeps the type.

type EditSurfaceType = 'record' | 'form' | 'settings'

type EditSurfaceState = { type: EditSurfaceType; readOnly: boolean }

type EditSurfaceProps = { type: EditSurfaceType; readOnly?: boolean; children?: ReactNode }

// `useEditSurface` is null outside any surface.
type EditSurfaceModule = {
  EditSurface: ComponentType<EditSurfaceProps>
  useEditSurface: () => EditSurfaceState | null
}

type DataFieldProps = { label: ReactNode; children?: ReactNode }

type SaveBarLabels = { text: string; discard: string; save: string; saving: string }

type SaveBarProps = {
  dirty: boolean
  busy?: boolean
  docked?: boolean
  onSave: () => void
  onDiscard: () => void
  labels: SaveBarLabels
}

export type AutoFieldResult =
  | { status: 'saved' }
  | { status: 'invalid'; error: string }
  | { status: 'failed' }

type AutoFieldLabels = { edit: string; hint: string; saved: string }

type AutoFieldProps = {
  label: string
  value: string
  onSave: (value: string) => Promise<AutoFieldResult> | AutoFieldResult
  readOnly?: boolean
  help?: string
  placeholder?: string
  maxLength?: number
  labels: AutoFieldLabels
}

export async function loadEditSurface() {
  const path = '../edit-surface'
  const module: EditSurfaceModule = await import(/* @vite-ignore */ path)
  return module
}

export async function loadDataField() {
  const path = '../data-field'
  const module: { DataField: ComponentType<DataFieldProps> } = await import(/* @vite-ignore */ path)
  return module.DataField
}

export async function loadSaveBar() {
  const path = '../save-bar'
  const module: { SaveBar: ComponentType<SaveBarProps> } = await import(/* @vite-ignore */ path)
  return module.SaveBar
}

export async function loadAutoField() {
  const path = '../auto-field'
  const module: { AutoField: ComponentType<AutoFieldProps> } = await import(/* @vite-ignore */ path)
  return module.AutoField
}
