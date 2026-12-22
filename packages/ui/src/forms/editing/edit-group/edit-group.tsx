import { type ReactNode, useLayoutEffect, useRef } from 'react'
import { focusFirstField } from '../../form/form'
import { EditSurface, useEditSurface, usePendingReport } from '../edit-surface/edit-surface'
import { SaveBar, type SaveBarLabels } from '../save-bar/save-bar'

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
  const group = useRef<HTMLFieldSetElement>(null)
  const inBar = useRef(false)
  const wasDirty = useRef(dirty)

  // Changes not yet saved make the screen around it ask before it closes.
  usePendingReport(dirty && !readOnly)

  // The bar goes when «Cancelar» or «Guardar» is pressed: the focus it held does not fall to the page.
  useLayoutEffect(() => {
    if (wasDirty.current && !dirty && inBar.current && group.current) {
      focusFirstField(group.current)
    }
    if (!dirty) inBar.current = false
    wasDirty.current = dirty
  }, [dirty])

  return (
    <EditSurface type="form" readOnly={readOnly}>
      <fieldset ref={group} aria-label={label} className="flex min-w-0 flex-col gap-4">
        {children}
        {/* biome-ignore lint/a11y/noStaticElementInteractions: only watches where the focus is */}
        <div
          className="contents"
          onFocus={() => {
            inBar.current = true
          }}
          onBlur={(event) => {
            // Removing the focused button gives no relatedTarget; going to another element does.
            if (event.relatedTarget) inBar.current = false
          }}
        >
          <SaveBar
            size="group"
            dirty={dirty}
            busy={busy}
            onSave={onSave}
            onCancel={onCancel}
            labels={labels}
          />
        </div>
      </fieldset>
    </EditSurface>
  )
}
