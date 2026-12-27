import type { ListState } from '@workampo/ui/data'
import { useState } from 'react'
import type { UnitRow } from '#app/use-cases/companies/units/units.types'
import { useRouteDrawer } from '../../../_shared/drawer/route-drawer/route-drawer'
import { matchesRow } from './_shared/row-match/row-match'
import type { useKeptRows } from './kept-rows/kept-rows.hook'
import { strongestFirst } from './record/access-notes/access-notes'
import type { RowChange } from './record/record.access-changes.hook'

// What the page does with people: it opens their record, also to give them an access, and one whose accesses change stays
// where they are in the list until it asks for something else.
export function useTeamPeople({
  state,
  units,
  kept,
}: {
  state: ListState
  units: UnitRow[]
  kept: Pick<ReturnType<typeof useKeptRows>, 'hold' | 'settle' | 'mark' | 'release'>
}) {
  const record = useRouteDrawer('member')
  const [givenTo, setGivenTo] = useState<string | null>(null)

  function startChange(id: string): RowChange {
    const row = kept.hold(id)

    return {
      done(accesses) {
        const [access] = strongestFirst(units, accesses)
        // One opened by its address may not be in the list; with none left that the reader sees, they go from it.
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

  return {
    open(id: string) {
      setGivenTo(null)
      record.open(id)
    },
    // «Dar acceso…»: their record, on its accesses and with the block open.
    give(id: string) {
      setGivenTo(id)
      record.open(id, 'access')
    },
    isGiving: (id: string) => givenTo === id,
    startChange: (id: string) => () => startChange(id),
    lost() {
      if (record.value !== undefined) kept.release(record.value)
      record.close()
    },
  }
}
