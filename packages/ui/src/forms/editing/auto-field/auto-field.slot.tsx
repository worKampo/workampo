import type { MouseEvent } from 'react'
import { cx } from '../../../_shared/cx'
import { DeferredTooltip } from '../../../overlays/deferred-tooltip/deferred-tooltip'
import { FormsIcons } from '../../forms-icons'

const actClass =
  'grid size-7 cursor-pointer place-items-center rounded-md text-text-2 transition-colors duration-100'

// A press keeps the focus in the field, so the click acts before any blur: a blur saves, and ✕ must not save what it discards.
const holdFocus = (event: MouseEvent) => event.preventDefault()

// The right slot of the field is its state: ✓ and ✕ once the value changed, the check after saving, the pencil on hover.
export function AutoFieldSlot({
  keys,
  held = false,
  done,
  labels,
  onEdit,
  onSave,
  onDiscard,
}: {
  keys: 'none' | 'discard' | 'both'
  // ✓ and ✕ show without the focus too: the field waits for the person to choose.
  held?: boolean
  done: boolean
  labels: { edit: string; saved: string; save: string; discard: string }
  onEdit: () => void
  onSave: () => void
  onDiscard: () => void
}) {
  return (
    <>
      {keys !== 'none' && (
        // Out of the tab order: with a keyboard, Enter and Esc are there. On touch they show too, with no tooltip.
        <span
          className={cx(
            'absolute end-1 top-1/2 -translate-y-1/2 gap-0.5',
            held ? 'flex' : 'hidden group-focus-within:flex',
          )}
        >
          {keys === 'both' && (
            <DeferredTooltip content={`${labels.save} · Enter`}>
              <button
                type="button"
                tabIndex={-1}
                aria-label={labels.save}
                onMouseDown={holdFocus}
                onClick={onSave}
                className={`${actClass} hover:bg-pos-bg hover:text-pos`}
              >
                {FormsIcons.saved}
              </button>
            </DeferredTooltip>
          )}
          <DeferredTooltip content={`${labels.discard} · Esc`}>
            <button
              type="button"
              tabIndex={-1}
              aria-label={labels.discard}
              onMouseDown={holdFocus}
              onClick={onDiscard}
              className={`${actClass} hover:bg-neg-bg hover:text-neg`}
            >
              {FormsIcons.discard}
            </button>
          </DeferredTooltip>
        </span>
      )}
      {done && (
        <span
          role="status"
          aria-label={labels.saved}
          className="absolute end-1.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center text-pos"
        >
          {FormsIcons.saved}
        </span>
      )}
      {!done && !held && (
        <DeferredTooltip content={labels.edit}>
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            onClick={onEdit}
            className="absolute end-1.5 top-1/2 hidden size-6 -translate-y-1/2 cursor-text place-items-center text-text-2 group-hover:text-text group-hover:group-not-focus-within:grid pointer-coarse:hidden"
          >
            {FormsIcons.pencil}
          </button>
        </DeferredTooltip>
      )}
    </>
  )
}
