import type { AutoFieldResult } from '../auto-field/auto-field.types'

export type AutoPickLabels = { saved: string }

export type AutoPickOption = { key: string; label: string }

export type AutoPickBase<Value> = {
  label: string
  value: Value
  // The new value; the answer is the same as the field that saves itself (`saved`, `invalid`, `failed`, `ask`).
  onSave: (value: Value) => Promise<AutoFieldResult> | AutoFieldResult
  readOnly?: boolean
  help?: string
  labels: AutoPickLabels
}
