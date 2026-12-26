import { useListKeep } from '@workampo/ui/data'
import { useState } from 'react'
import type { Invitation } from '#app/use-cases/companies/invitations/read-invitation/read-invitation.hook'
import type { MemberRow } from '#app/use-cases/companies/members/list-members/list-members.hook'
import { rowOf, withKept } from './kept-invitations'

const NONE: MemberRow[] = []

// The invitations just created or renewed stay in sight whatever the page, the search or the filters say, until any of
// them changes (`queryKey`); one that is cancelled folds away.
export function useKeptInvitations(queryKey: string, items: MemberRow[]) {
  const { kept, keep, remove, removing } = useListKeep(queryKey)
  const [held, setHeld] = useState({ queryKey, added: NONE })
  if (held.queryKey !== queryKey) setHeld({ queryKey, added: NONE })
  const added = held.queryKey === queryKey ? held.added : NONE

  return {
    items: withKept(items, added),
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
    drop(id: string) {
      setHeld((last) => ({ ...last, added: last.added.filter((row) => row.id !== id) }))
      remove([id])
    },
  }
}
