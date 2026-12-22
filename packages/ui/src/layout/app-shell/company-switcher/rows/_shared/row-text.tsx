import type { CompanySwitcherRow } from '../../company-switcher.types'
import { CompanySwitcherIcons } from './icons'

// The name and the role, each on one line that follows its own direction; the full name is the accessible name.
export function RowText({ row }: { row: CompanySwitcherRow }) {
  return (
    <>
      {row.avatar}
      <span className="flex min-w-0 grow flex-col">
        <span dir="auto" className="truncate text-body leading-5 font-medium text-text">
          {row.name}
        </span>
        {row.role && (
          <span dir="auto" className="truncate text-xs leading-4 text-text-2">
            {row.role}
          </span>
        )}
      </span>
      {row.current && CompanySwitcherIcons.check}
    </>
  )
}
