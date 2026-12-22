import { reportMisuse, useEditSurface } from '../edit-surface/edit-surface'

// Inside a form the data save together, so the control that saves itself is a misuse there; read-only it is a data field.
export function usePickMode(name: string, readOnly: boolean | undefined): 'read' | 'edit' {
  const surface = useEditSurface()

  if (surface?.type === 'form') {
    reportMisuse(`${name} inside a form: there the data save together, use a Field.`)
  }
  return readOnly || surface?.readOnly ? 'read' : 'edit'
}
