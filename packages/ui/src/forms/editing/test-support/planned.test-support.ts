import type { ComponentType, ReactNode } from 'react'
import { DataField } from '../data-field'
import { EditSurface, useEditSurface } from '../edit-surface'
import { SaveBar } from '../save-bar'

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
  const module: EditSurfaceModule = { EditSurface, useEditSurface }
  return module
}

export async function loadDataField() {
  const component: ComponentType<DataFieldProps> = DataField
  return component
}

export async function loadSaveBar() {
  const component: ComponentType<SaveBarProps> = SaveBar
  return component
}

export async function loadAutoField() {
  const path = '../auto-field'
  const module: { AutoField: ComponentType<AutoFieldProps> } = await import(/* @vite-ignore */ path)
  return module.AutoField
}
