import { useListKeep } from '@workampo/ui/data'
import { useState } from 'react'
import type { Invitation } from '#app/use-cases/companies/invitations/read-invitation/read-invitation.hook'
import type { MemberRow } from '#app/use-cases/companies/members/list-members/list-members.hook'
import type { UnitRow } from '#app/use-cases/companies/units/units.types'
import { rowOf, type Stay, withKept, withStays } from './kept-rows'

const NONE: MemberRow[] = []
const NO_STAYS: Stay[] = []

// The invitations just created or renewed stay in sight whatever the page, the search or the filters say, until any of
// them changes (`queryKey`). A person whose accesses change stays where they are. One cancelled, or a person removed,
// folds away.
export function useKeptRows(
  queryKey: string,
  { items, units }: { items: MemberRow[]; units: UnitRow[] },
) {
  const { kept, keep, remove, removing } = useListKeep(queryKey)
  const [held, setHeld] = useState({ queryKey, added: NONE, stays: NO_STAYS })
  if (held.queryKey !== queryKey) setHeld({ queryKey, added: NONE, stays: NO_STAYS })
  const { added, stays } = held.queryKey === queryKey ? held : { added: NONE, stays: NO_STAYS }
  const shown = withStays(withKept(items, added), stays)
  const setStays = (change: (stays: Stay[]) => Stay[]) =>
    setHeld((last) => ({ ...last, stays: change(last.stays) }))
  // One just created is among the added ones too.
  const put = (rows: MemberRow[]) => {
    const now = new Map(rows.map((row) => [row.id, row]))
    setHeld((last) => ({
      ...last,
      added: last.added.map((row) => now.get(row.id) ?? row),
      stays: last.stays.map((stay) => ({ ...stay, row: now.get(stay.row.id) ?? stay.row })),
    }))
  }
  const letGo = (id: string) =>
    setHeld((last) => ({
      ...last,
      added: last.added.filter((row) => row.id !== id),
      stays: last.stays.filter(({ row }) => row.id !== id),
    }))
  const rowsOf = (invitations: Invitation[]) => invitations.map((one) => rowOf(one, units))

  return {
    items: shown,
    kept,
    removing,
    add(created: Invitation[]) {
      setHeld((last) => ({ ...last, added: [...rowsOf(created), ...last.added] }))
      keep({ fresh: created.map(({ id }) => id) })
    },
    change(renewed: Invitation[]) {
      put(rowsOf(renewed))
      keep({ changed: renewed.map(({ id }) => id) })
    },
    // Before its change is sent, so the row does not blink. The row as it is, or none if the page does not have it.
    hold(id: string): MemberRow | undefined {
      const at = shown.findIndex((row) => row.id === id)
      const row = shown[at]
      if (row)
        setStays((last) =>
          last.some((stay) => stay.row.id === id) ? last : [...last, { row, at }],
        )

      return row
    },
    // The held row as its change leaves it. Nothing if it is no longer held.
    settle: (row: MemberRow) => put([row]),
    mark: (id: string) => keep({ changed: [id] }),
    release: letGo,
    drop(id: string) {
      letGo(id)
      remove([id])
    },
  }
}
