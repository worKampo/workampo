import { cx } from '../../_shared/cx'
import type { Slots } from './app-shell.types'

// Search and notifications share one row: search, which grows, and the bell at its right. The rail stacks the two icons.
// The slots are the features' own (their PRDs); the shell only lays them out, and draws nothing while both are empty.
export function SearchRow({
  search,
  notifications,
  rail = false,
}: Pick<Slots, 'search' | 'notifications'> & { rail?: boolean }) {
  if (!(search || notifications)) return null

  // One tree in both modes, so a focused search is not remounted when the rail unfolds on keyboard focus.
  return (
    <div className={cx('flex w-full gap-1', rail ? 'flex-col items-center' : 'items-center')}>
      <div className={rail ? undefined : 'min-w-0 grow'}>{search}</div>
      {notifications}
    </div>
  )
}
