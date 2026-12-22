import { cx } from '../../../../../_shared/cx'
import type { CompanySwitcherRow } from '../../company-switcher.types'
import { stayOnCurrent } from './click'
import { RowText } from './row-text'

// A row of the side menu's disclosure: a plain link, at least 44 px high.
export function DisclosureRow({
  row,
  onNavigate,
}: {
  row: CompanySwitcherRow
  onNavigate?: (() => void) | undefined
}) {
  return (
    <a
      href={row.href}
      aria-current={row.current ? 'true' : undefined}
      onClick={(event) => {
        stayOnCurrent(row, event)
        onNavigate?.()
      }}
      className={cx(
        'flex h-11 items-center gap-2.5 rounded-lg px-2 text-text-1 hover:bg-nav-hover',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui',
      )}
    >
      <RowText row={row} />
    </a>
  )
}
