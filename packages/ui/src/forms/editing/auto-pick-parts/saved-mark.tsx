import { cx } from '../../../_shared/cx'
import { FormsIcons } from '../../forms-icons'

// The green ✓ a control shows for 1.5 s once it saved; a screen reader hears «Guardado». The live region is
// always there and empty: one added together with its text is often not announced.
export function SavedMark({
  label,
  done,
  className = 'size-6',
}: {
  label: string
  done: boolean
  // Its box and place; 24 px by default, beside a control.
  className?: string
}) {
  return (
    <span
      role="status"
      className={cx('pointer-events-none grid place-items-center text-pos', className)}
    >
      {done && (
        <>
          <span aria-hidden="true" className="contents">
            {FormsIcons.saved}
          </span>
          <span className="sr-only">{label}</span>
        </>
      )}
    </span>
  )
}
