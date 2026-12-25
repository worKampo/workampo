import type { ReactNode } from 'react'
import { MenuItem, Tooltip } from '../../../overlays/overlays'
import type { ListView } from '../../config/_shared/list-config'
import { DataIcons } from '../../data-icons'
import type { DataListLabels } from '../../data-list/data-list.types'
import type { SavingViews } from './views-button.saved-views.hook'

// One that cannot be used can still be reached, so that its tooltip says why; choosing it leaves the menu open.
function SaveItem({
  disabled,
  why,
  onSelect,
  children,
}: {
  disabled: boolean
  why?: string | undefined
  onSelect: () => void
  children: ReactNode
}) {
  const item = (
    <MenuItem
      aria-disabled={disabled || undefined}
      onSelect={(event) => (disabled ? event.preventDefault() : onSelect())}
    >
      {children}
    </MenuItem>
  )

  return why ? (
    <Tooltip content={why} side="left">
      {item}
    </Tooltip>
  ) : (
    item
  )
}

// What saves in the menu of the views button: «Guardar vista…» on a predefined view; on one of the person's, «Guardar
// cambios», «Guardar como nueva…» and «Renombrar vista…». Saving waits for a change, and a new view for room.
export function SavedViewItems({
  view,
  edited,
  saving,
  labels: { savedViews: labels },
}: {
  view: ListView
  edited: boolean
  saving: SavingViews
  labels: DataListLabels
}) {
  const full = saving.actions?.full === true
  const asNew = {
    disabled: !edited || full,
    why: full ? labels.full : undefined,
    onSelect: () => saving.ask('save'),
  }
  if (!view.saved)
    return (
      <SaveItem {...asNew}>
        {DataIcons.save}
        {labels.save}
      </SaveItem>
    )

  return (
    <>
      <SaveItem disabled={!edited} onSelect={() => void saving.saveChanges()}>
        {DataIcons.save}
        {labels.saveChanges}
      </SaveItem>
      <SaveItem {...asNew}>
        {DataIcons.saveAs}
        {labels.saveAs}
      </SaveItem>
      <MenuItem onSelect={() => saving.ask('rename')}>
        {DataIcons.rename}
        {labels.rename}
      </MenuItem>
    </>
  )
}
