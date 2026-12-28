import type { ListState } from '@workampo/ui/data'
import type { UnitRow } from '#app/use-cases/companies/units/units.types'
import { matchesRow } from '../_shared/row-match/row-match'
import { strongestFirst } from '../record/access-notes/access-notes'
import type { RowChange } from '../record/record.access-changes.hook'
import type { useKeptRows } from './kept-rows.hook'

export type KeptRows = Pick<
  ReturnType<typeof useKeptRows>,
  'hold' | 'settle' | 'mark' | 'release' | 'drop'
>

// The row of a person or an invitation as an access changes: it stays where it is, up to date, until the list asks for
// something else.
export function startRowChange(
  id: string,
  { kept, state, units }: { kept: KeptRows; state: ListState; units: UnitRow[] },
): RowChange {
  const row = kept.hold(id)

  return {
    done(accesses) {
      const [access] = strongestFirst(units, accesses)
      // One opened by its address may not be in the list; with none left that the reader sees, it goes from it.
      if (!row || !access) {
        kept.release(id)
        return true
      }
      const changed = { ...row, access, accesses: accesses.length }
      const matches = matchesRow(changed, { units, ...state, accesses })
      kept.settle(changed)
      // The list judges a marked row by its strongest access alone: one that is there for another is not marked.
      if (!matches || matchesRow(changed, { units, ...state })) kept.mark(id)

      return matches
    },
    undone() {
      if (row) kept.settle(row)
    },
  }
}
