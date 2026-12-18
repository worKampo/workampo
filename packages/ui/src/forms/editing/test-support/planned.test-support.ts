import type { ComponentType, ReactNode } from 'react'
import { AutoField, type AutoFieldProps, type AutoFieldResult } from '../auto-field'
import { DataField } from '../data-field'
import { EditGroup } from '../edit-group'
import { EditSurface, useEditSurface } from '../edit-surface'
import { SaveBar } from '../save-bar'

// Ticket #453: the pieces the first wave tests before they exist. Each loader imports its module at run
// time, so a missing module fails only the `it.fails` test that needs it (a static import would stop the
// whole file, and the type checker would reject it). The shapes below are the contract the tests rely on.
// When the implementer has built a piece, it turns its loader into a plain import here and keeps the type.

type EditSurfaceType = 'record' | 'form' | 'settings'

type EditSurfaceState = { type: EditSurfaceType; readOnly: boolean }

type EditSurfaceProps = {
  type: EditSurfaceType
  readOnly?: boolean
  children?: ReactNode
}

// `useEditSurface` is null outside any surface.
type EditSurfaceModule = {
  EditSurface: ComponentType<EditSurfaceProps>
  useEditSurface: () => EditSurfaceState | null
}

type DataFieldProps = { label: ReactNode; children?: ReactNode }

// Ticket #542: the save bar has two sizes and «Cancelar» (labels `cancel`, callback `onCancel`), and the edit group
// is new. Both are loaded at run time through a computed path (SaveBar exists with its older props, so a static
// import would not type-check against the new ones).
type SaveBarLabels = {
  text: string
  cancel: string
  save: string
  saving: string
}

type SaveBarProps = {
  dirty: boolean
  busy?: boolean
  size?: 'form' | 'group'
  docked?: boolean
  onSave: () => void
  onCancel: () => void
  labels: SaveBarLabels
}

type EditGroupProps = {
  label: string
  dirty: boolean
  busy?: boolean
  onSave: () => void
  onCancel: () => void
  labels: SaveBarLabels
  children?: ReactNode
}

export type { AutoFieldResult }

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

export async function loadEditGroup() {
  const component: ComponentType<EditGroupProps> = EditGroup
  return component
}

export async function loadAutoField() {
  const component: ComponentType<AutoFieldProps> = AutoField
  return component
}

// Ticket #542: the controls that save themselves (`auto-pick.tsx`, planned module). The loader imports it at run
// time through a computed path, so a missing module fails only the `it.fails` test that needs it.
export type AutoPickResult = AutoFieldResult | { status: 'ask' }

type AutoPickLabels = { saved: string }

type AutoPickOption = { key: string; label: string }

type AutoPickBase<Value> = {
  label: string
  value: Value
  onSave: (value: Value) => Promise<AutoPickResult> | AutoPickResult
  readOnly?: boolean
  help?: string
  labels: AutoPickLabels
}

type AutoSelectProps = AutoPickBase<string> & {
  options: AutoPickOption[]
}

type AutoDateProps = AutoPickBase<string>

type AutoChecksProps = AutoPickBase<string[]> & {
  options: AutoPickOption[]
}

type AutoPickModule = {
  AutoSelect: ComponentType<AutoSelectProps>
  AutoDate: ComponentType<AutoDateProps>
  AutoChecks: ComponentType<AutoChecksProps>
}

const AUTO_PICK = '../auto-pick'

export async function loadAutoFieldAsking() {
  const component: ComponentType<AutoFieldProps> = AutoField
  return component
}

export async function loadAutoPick() {
  const module: unknown = await import(/* @vite-ignore */ AUTO_PICK)
  const { AutoSelect, AutoDate, AutoChecks } = module as Partial<AutoPickModule>
  if (!AutoSelect || !AutoDate || !AutoChecks) throw new Error('auto-pick is not built yet')
  const loaded: AutoPickModule = { AutoSelect, AutoDate, AutoChecks }
  return loaded
}
