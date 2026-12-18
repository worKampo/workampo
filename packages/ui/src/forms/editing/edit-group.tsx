import type { ReactNode } from 'react'
import { EditSurface, useEditSurface } from './edit-surface'
import { SaveBar, type SaveBarLabels } from './save-bar'

// docs/design/components.md, "Edit group": data that only make sense together, saved together. A group named
// by its label that is a form surface for what it holds, with the group-size save bar under it while dirty.
// The screen keeps the values and passes `dirty`; «Cancelar» puts them back with no question.
export function EditGroup({
  label,
  dirty,
  busy = false,
  onSave,
  onCancel,
  labels,
  children,
}: {
  label: string
  dirty: boolean
  busy?: boolean
  onSave: () => void
  onCancel: () => void
  labels: SaveBarLabels
  children?: ReactNode
}) {
  const readOnly = useEditSurface()?.readOnly ?? false

  return (
    <EditSurface type="form" readOnly={readOnly}>
      <fieldset aria-label={label} className="flex min-w-0 flex-col gap-4">
        {children}
        <SaveBar
          size="group"
          dirty={dirty}
          busy={busy}
          onSave={onSave}
          onCancel={onCancel}
          labels={labels}
        />
      </fieldset>
    </EditSurface>
  )
}
