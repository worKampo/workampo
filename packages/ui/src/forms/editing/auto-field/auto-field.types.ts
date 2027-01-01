import type { Ref } from 'react'
import type { Suggestion } from '../../suggest/suggest-input/suggest-input'

export type AutoFieldResult =
  // `value` is what was saved, when the screen keeps it written another way («edificio» is saved as «Edificio»).
  | { status: 'saved'; value?: string }
  | { status: 'invalid'; error: string }
  | { status: 'failed' }
  // The screen asks the person first (a dialog): the saved value comes back, no ✓ and no error.
  | { status: 'ask' }
  // Someone else put `theirs` while it was being edited: nothing was saved, and `notice` says so until the person
  // chooses.
  | { status: 'conflict'; theirs: string; notice: string }

// `save` and `discard` name the ✓ and ✕ buttons; their tooltips add the key («Guardar · Enter»).
// `keepMine` and `keepTheirs` name them while the notice that someone else changed it lasts.
export type AutoFieldLabels = {
  edit: string
  hint: string
  saved: string
  save: string
  discard: string
  keepMine?: string
  keepTheirs?: string
}

// What its screen can ask of the field.
export type AutoFieldHandle = {
  // What it held when the edit being saved began: another value there now is someone else's. Once the save it began on is
  // undone, what the undo left. Null with no edit.
  editedFrom: () => string | null
  // Once the last save is undone.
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
