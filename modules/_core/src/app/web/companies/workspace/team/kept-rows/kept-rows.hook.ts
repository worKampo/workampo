import { useListKeep } from '@workampo/ui/data'
import { useState } from 'react'
import type { Invitation } from '#app/use-cases/companies/invitations/read-invitation/read-invitation.hook'
import type { MemberRow } from '#app/use-cases/companies/members/list-members/list-members.hook'
import { rowOf, type Stay, withKept, withStays } from './kept-rows'

const NONE: MemberRow[] = []
const NO_STAYS: Stay[] = []

// The invitations just created or renewed stay in sight whatever the page, the search or the filters say, until any of
// them changes (`queryKey`). A person whose accesses change stays where they are. One cancelled, or a person removed,
// folds away.
export function useKeptRows(queryKey: string, items: MemberRow[]) {
  const { kept, keep, remove, removing } = useListKeep(queryKey)
  const [held, setHeld] = useState({ queryKey, added: NONE, stays: NO_STAYS })
  if (held.queryKey !== queryKey) setHeld({ queryKey, added: NONE, stays: NO_STAYS })
  const { added, stays } = held.queryKey === queryKey ? held : { added: NONE, stays: NO_STAYS }
  const shown = withStays(withKept(items, added), stays)
  const setStays = (change: (stays: Stay[]) => Stay[]) =>
    setHeld((last) => ({ ...last, stays: change(last.stays) }))

  return {
    items: shown,
    kept,
    removing,
    add(created: Invitation[]) {
      setHeld((last) => ({ ...last, added: [...created.map(rowOf), ...last.added] }))
      keep({ fresh: created.map(({ id }) => id) })
    },
    change(renewed: Invitation[]) {
      const now = new Map(renewed.map((invitation) => [invitation.id, rowOf(invitation)]))
      setHeld((last) => ({ ...last, added: last.added.map((row) => now.get(row.id) ?? row) }))
      keep({ changed: [...now.keys()] })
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
    settle: (row: MemberRow) =>
      setStays((last) => last.map((stay) => (stay.row.id === row.id ? { ...stay, row } : stay))),
    mark: (id: string) => keep({ changed: [id] }),
    release: (id: string) => setStays((last) => last.filter(({ row }) => row.id !== id)),
    drop(id: string) {
      setHeld((last) => ({
        ...last,
        added: last.added.filter((row) => row.id !== id),
        stays: last.stays.filter(({ row }) => row.id !== id),
      }))
      remove([id])
    },
  }
}
