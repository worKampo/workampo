import { DeferredTooltip } from '../../overlays/deferred-tooltip'
import { FormsIcons } from '../forms-icons'

const kbdClass =
  'inline-flex min-w-4 items-center justify-center rounded-sm border border-b-2 border-info-border bg-info-bg px-1 text-xs leading-4 font-medium text-info'

// The parent is already hidden from assistive technology; the key says so too, for the checks that look at the key alone.
function Key({ children }: { children: string }) {
  return (
    // biome-ignore lint/a11y/noAriaHiddenOnFocusable: a kbd is not focusable, the rule takes it for unknown.
    <kbd aria-hidden="true" className={kbdClass}>
      {children}
    </kbd>
  )
}

// The right slot of the field is its state: the keys once the value changed, the check after saving, the pencil on hover.
export function AutoFieldSlot({
  keys,
  done,
  labels,
  onEdit,
}: {
  keys: 'none' | 'esc' | 'both'
  done: boolean
  labels: { edit: string; saved: string }
  onEdit: () => void
}) {
  return (
    <>
      {keys !== 'none' && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute end-2 top-1/2 hidden -translate-y-1/2 gap-1 group-focus-within:flex pointer-coarse:hidden pointer-coarse:group-focus-within:hidden"
        >
          {keys === 'both' && <Key>Enter</Key>}
          <Key>Esc</Key>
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
      {!done && (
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
