import { cx } from '../../../_shared/cx'
import { FormsIcons } from '../../forms-icons'

// The green ✓ a control shows for 1.5 s once it saved; a screen reader hears it as «Guardado».
export function SavedMark({ label, className }: { label: string; className?: string }) {
  return (
    <span
      role="status"
      aria-label={label}
      className={cx('grid size-6 place-items-center text-pos', className)}
    >
      {FormsIcons.saved}
    </span>
  )
}
