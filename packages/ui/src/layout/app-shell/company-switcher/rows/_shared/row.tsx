import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import type { CompanySwitcherRow } from '../../company-switcher.types'
import { stayOnCurrent } from './click'
import { RowText } from './row-text'

// A row of the menu: a link, so a click with Ctrl opens another tab; Radix checks and closes it.
export function MenuRow({ row, onClose }: { row: CompanySwitcherRow; onClose: () => void }) {
  return (
    <DropdownMenu.RadioItem value={row.key} asChild>
      <a
        href={row.href}
        onClick={(event) => {
          stayOnCurrent(row, event)
          // A prevented click skips Radix's own close.
          if (event.defaultPrevented) onClose()
        }}
        className="flex min-h-11 cursor-default items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-text-1 outline-none select-none data-highlighted:bg-surface-hover"
      >
        <RowText row={row} />
      </a>
    </DropdownMenu.RadioItem>
  )
}
