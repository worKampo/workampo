import { Button } from '../../actions/button/button'
import { AlertDialog } from '../alert-dialog/alert-dialog'

// The question a dirty drawer asks before closing: «¿Descartar los cambios?».
export function DrawerDiscard({
  open,
  labels,
  onKeep,
  onDiscard,
  returnFocus,
}: {
  open: boolean
  labels: { title: string; description: string; keep: string; confirm: string }
  onKeep: () => void
  onDiscard: () => void
  returnFocus: () => HTMLElement | null
}) {
  return (
    <AlertDialog
      open={open}
      title={labels.title}
      description={labels.description}
      onCancel={onKeep}
      returnFocus={returnFocus}
      actions={
        <>
          <Button variant="secondary" onClick={onKeep}>
            {labels.keep}
          </Button>
          <Button variant="danger" onClick={onDiscard}>
            {labels.confirm}
          </Button>
        </>
      }
    />
  )
}
