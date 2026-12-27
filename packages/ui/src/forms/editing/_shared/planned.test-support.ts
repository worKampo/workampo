import type { ComponentType, ReactNode } from 'react'
import { AutoField } from '../auto-field/auto-field'
import type { AutoFieldProps, AutoFieldResult } from '../auto-field/auto-field.types'
import { AutoChecks } from '../auto-pick/auto-pick.auto-checks'
import { AutoDate } from '../auto-pick/auto-pick.auto-date'
import { AutoSelect } from '../auto-pick/auto-pick.auto-select'
import { DataField } from '../data-field/data-field'
import { EditGroup } from '../edit-group/edit-group'
import { EditSurface, useEditSurface } from '../edit-surface/edit-surface'
import { SaveBar } from '../save-bar/save-bar'

// Loaders of the editing pieces for the tests, with the shapes of the contract the tests rely on.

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

// Ticket #542: the controls that save themselves.
export type AutoPickResult = AutoFieldResult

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
  compact?: boolean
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

export async function loadAutoFieldAsking() {
  const component: ComponentType<AutoFieldProps> = AutoField
  return component
}

export async function loadAutoPick() {
  const loaded: AutoPickModule = { AutoSelect, AutoDate, AutoChecks }
  return loaded
}
