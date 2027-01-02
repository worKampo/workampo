import type { ListState } from '@workampo/ui/data'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Invitation } from '#app/use-cases/companies/invitations/read-invitation/read-invitation.hook'
import type { MemberRow } from '#app/use-cases/companies/members/list-members/list-members.hook'
import type { UnitRow } from '#app/use-cases/companies/units/units.types'
import { useRouteDrawer } from '../../../_shared/drawer/route-drawer/route-drawer'
import { pageTitle } from '../../../_shared/page-title-focus/page-title-focus'
import { nameBesideRow } from '../../../_shared/row-focus'
import { useToast } from '../../../_shared/toast/toast'
import { matchesRow } from './_shared/row-match/row-match'
import { rowOf } from './kept-rows/kept-rows'
import { useKeptRows } from './kept-rows/kept-rows.hook'
import { startRowChange } from './kept-rows/kept-rows.row-change'
import { type Invited, useRenewal } from './renewal/renewal.hook'

type Notice = { tone: 'success' | 'error'; text: string }

// What asks the API again, as the list has it: any change of these puts every row back.
const queryOf = ({ view, q, sort, page, pageSize, f }: ListState) =>
  JSON.stringify([view, q, sort, page, pageSize, f])

// What the page does with invitations: the ones just made or renewed stay in sight, one is cancelled after its dialog,
// and what came of it is said.
export function useTeamInvitations({
  slug,
  state,
  rows,
  units,
}: {
  slug: string
  state: ListState
  rows: MemberRow[]
  units: UnitRow[]
}) {
  const { t } = useTranslation('team')
  const toast = useToast()
  const panel = useRouteDrawer('panel')
  const record = useRouteDrawer('invitation')
  const kept = useKeptRows(queryOf(state), { items: rows, units })
  const [cancelling, setCancelling] = useState<Invited | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const open = kept.items.find(
    ({ invitation }) => invitation !== null && invitation.altKey === record.value,
  )
  // The record open when an answer comes, which may not be the one open when it was asked for.
  const shown = useRef(record.value)
  useEffect(() => {
    shown.current = record.value
  })
  // Its row and its record go: it is cancelled, or it is no longer pending.
  const leave = ({ id, altKey }: Pick<Invited, 'id' | 'altKey'>) => {
    // Its address may carry the id, or the code typed in another case.
    const ref = shown.current?.toLowerCase()
    if (ref && [id, altKey?.toLowerCase()].includes(ref)) record.close()
    kept.drop(id)
  }
  const renewal = useRenewal({
    slug,
    items: kept.items,
    onRenewed: kept.change,
    onGone: leave,
  })
  // Once the form or the dialog is gone: a toast raised inside a modal that closes at once is lost with it.
  const isInviting = panel.value !== undefined
  useEffect(() => {
    if (notice === null || isInviting) return
    toast(notice)
    setNotice(null)
  }, [notice, isInviting, toast])

  function created(invitations: Invitation[]) {
    kept.add(invitations)
    const off = invitations
      .map((invitation) => rowOf(invitation, units))
      .filter((row) => !matchesRow(row, { units, ...state }))
    const [first] = off
    if (first)
      setNotice({
        tone: 'success',
        text: t('invited.out_of_view', { count: off.length, email: first.email }),
      })
  }
  // The row that had the focus goes, so the focus goes to the row beside it or, with none left, to the title.
  function cancelled(next: Notice) {
    const beside = cancelling && nameBesideRow(cancelling.id)
    if (cancelling) leave(cancelling)
    setCancelling(null)
    setNotice(next)
    requestAnimationFrame(() => (beside?.isConnected ? beside : pageTitle())?.focus())
  }

  return {
    ...kept,
    created,
    renewal,
    open,
    startChange: (id: string) => startRowChange(id, { kept, state, units }),
    // Its record found that it is no longer there, or that it has no access left that the reader sees: that one can come
    // back with «Deshacer», so its row is let go and not dropped.
    lost() {
      if (open) kept.release(open.id)
      record.close()
    },
    cancelling,
    ask: setCancelling,
    keep: () => setCancelling(null),
    done: () => cancelled({ tone: 'success', text: t('invitation.cancelled') }),
    gone: () => cancelled({ tone: 'error', text: t('invitation.gone') }),
  }
}
