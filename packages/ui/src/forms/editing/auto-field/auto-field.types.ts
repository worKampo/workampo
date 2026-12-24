import type { Ref } from 'react'
import type { Suggestion } from '../../suggest/suggest-input/suggest-input'

export type AutoFieldResult =
  // `value` is what was saved, when the screen keeps it written another way («edificio» is saved as «Edificio»).
  | { status: 'saved'; value?: string }
  | { status: 'invalid'; error: string }
  | { status: 'failed' }
  // The screen asks the person first (a dialog): the saved value comes back, no ✓ and no error.
  | { status: 'ask' }

// `save` and `discard` name the ✓ and ✕ buttons; their tooltips add the key («Guardar · Enter»).
export type AutoFieldLabels = {
  edit: string
  hint: string
  saved: string
  save: string
  discard: string
}

// What its screen can ask of the field once it undid the last save.
export type AutoFieldHandle = {
  // Shows what the screen passes, also when it is what was there before the save, and takes the focus if nothing has it.
  putBack: () => void
}

export type AutoFieldProps = {
  handle?: Ref<AutoFieldHandle>
  label: string
  value: string
  onSave: (value: string) => Promise<AutoFieldResult> | AutoFieldResult
  readOnly?: boolean
  help?: string
  placeholder?: string
  maxLength?: number
  keepSpaces?: boolean
  // Values to pick from, each with its icon if it has one; the field takes any other text too. A pick saves.
  suggestions?: Suggestion[]
  labels: AutoFieldLabels
}
