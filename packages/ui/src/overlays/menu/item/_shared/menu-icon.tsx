import { cx } from '../../../../_shared/cx'
import { MenuIcons } from './menu-icons'

export type MenuIconName = keyof typeof MenuIcons

// The icon of an item: before its text for what the item is, after it for what it does.
export function MenuIcon({ name }: { name: MenuIconName }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={cx('size-4 shrink-0', name === 'check' && 'text-pos')}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {MenuIcons[name]}
    </svg>
  )
}
