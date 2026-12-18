import { cx } from '../../_shared/cx'
import { buttonClassName } from '../../actions/button'
import { useEditSurface } from './edit-surface'

type SaveBarLabels = { text: string; discard: string; save: string; saving: string }

// The bar of unsaved changes, an inverted surface (docs/design/components.md, "Save bar"). It appears and
// goes at once, with no motion. Floating on a page, or docked as a drawer's foot.
export function SaveBar({
  dirty,
  busy = false,
  docked = false,
  onSave,
  onDiscard,
  labels,
}: {
  dirty: boolean
  busy?: boolean
  docked?: boolean
  onSave: () => void
  onDiscard: () => void
  labels: SaveBarLabels
}) {
  const surface = useEditSurface()

  if (!dirty || surface?.readOnly) return null

  const bar = (
    <section
      aria-label={labels.text}
      className={cx(
        'flex flex-wrap items-center gap-3 bg-text text-bg',
        docked
          ? 'justify-between px-4 py-3'
          : 'w-max max-w-full justify-center rounded-lg py-3 ps-4 pe-3 shadow-(--shadow-float)',
      )}
    >
      <span className="text-sm">{labels.text}</span>
      <div className={cx('flex flex-wrap gap-2', docked && 'ms-auto')}>
        <button
          type="button"
          onClick={onDiscard}
          className={cx(
            buttonClassName({ variant: 'secondary', size: 'small' }),
            // The default ring is the bar's own colour: on ink it is drawn in the page's.
            'border-bg text-bg hover:border-bg hover:text-bg focus-visible:outline-bg!',
          )}
        >
          {labels.discard}
        </button>
        <button
          type="button"
          aria-busy={busy || undefined}
          onClick={() => {
            if (!busy) onSave()
          }}
          className={cx(
            buttonClassName({ variant: 'primary', size: 'small' }),
            'bg-bg text-text hover:bg-bg focus-visible:outline-bg! aria-busy:before:border-current',
          )}
        >
          {busy ? labels.saving : labels.save}
        </button>
      </div>
    </section>
  )

  // Floating: a strip 16 px from the sides keeps the bar's max width at the page's minus 32 px.
  return docked ? bar : <div className="sticky bottom-4 flex justify-center px-4">{bar}</div>
}
