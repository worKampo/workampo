import { cx } from '../../../_shared/cx'
import { buttonClassName } from '../../../actions/button/button'
import { useEditSurface } from '../edit-surface/edit-surface'

export type SaveBarLabels = { text: string; cancel: string; save: string; saving: string }

// The bar of unsaved changes, an inverted surface (docs/design/components.md, "Save bar"), in two sizes: a
// create form's (`form`, sticky on a page or `docked` as a drawer's foot) and a group's (`group`, static
// under its group). It appears and goes at once, with no motion.
export function SaveBar({
  dirty,
  busy = false,
  disabled = false,
  size = 'form',
  docked = false,
  onSave,
  form,
  onCancel,
  labels,
}: {
  dirty: boolean
  busy?: boolean
  // What is written cannot be saved as it is; the form says why.
  disabled?: boolean
  size?: 'form' | 'group'
  docked?: boolean
  onSave?: () => void
  // The id of a form outside the bar (a drawer's body): the save button submits it, so its validation runs.
  form?: string
  onCancel: () => void
  labels: SaveBarLabels
}) {
  const surface = useEditSurface()

  if (!dirty || surface?.readOnly) return null

  const group = size === 'group'
  // Docked, the text is only the region's name: the foot shows «Cancelar» and the button.
  const showText = group || !docked
  let layout = 'w-full justify-between rounded-xl py-3 ps-4 pe-3 shadow-(--shadow-float)'
  if (group) layout = 'w-full justify-between rounded-xl py-2 ps-3.5 pe-2 text-body'
  if (docked && !group) layout = 'justify-end px-6 py-4 max-sm:px-4'
  const bar = (
    <section
      aria-label={labels.text}
      className={cx('flex flex-wrap items-center gap-3 bg-text text-bg', layout)}
    >
      {showText && <span className={group ? undefined : 'text-body'}>{labels.text}</span>}
      <div className={cx('flex flex-wrap gap-2', showText && 'ms-auto')}>
        <button
          type="button"
          onClick={onCancel}
          className={buttonClassName({ variant: 'inverted-secondary', size: 'small' })}
        >
          {labels.cancel}
        </button>
        <button
          type={form ? 'submit' : 'button'}
          form={form}
          disabled={disabled}
          aria-busy={busy || undefined}
          onClick={(event) => {
            if (busy) event.preventDefault()
            else onSave?.()
          }}
          className={buttonClassName({ variant: 'inverted', size: 'small' })}
        >
          {busy ? labels.saving : labels.save}
        </button>
      </div>
    </section>
  )

  // On a page it stays 16 px above the bottom while scrolling, as wide as the form that holds it.
  return docked || group ? bar : <div className="sticky bottom-4">{bar}</div>
}
