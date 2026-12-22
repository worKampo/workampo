export type AutoFieldResult =
  | { status: 'saved' }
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

export type AutoFieldProps = {
  label: string
  value: string
  onSave: (value: string) => Promise<AutoFieldResult> | AutoFieldResult
  readOnly?: boolean
  help?: string
  placeholder?: string
  maxLength?: number
  keepSpaces?: boolean
  // Values already in use: the field lists them to pick from, and takes any other text. A pick saves.
  suggestions?: string[]
  labels: AutoFieldLabels
}
