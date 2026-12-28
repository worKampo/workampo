import type { ListState } from '@workampo/ui/data'
import { useEffect, useRef, useState } from 'react'
import type { UnitRow } from '#app/use-cases/companies/units/units.types'
import { useRouteDrawer } from '../../../_shared/drawer/route-drawer/route-drawer'
import { useToast } from '../../../_shared/toast/toast'
import { pageTitle } from '../_shared/page-title-focus/page-title-focus'
import { nameBesideRow } from './_shared/row-focus'
import { matchesRow } from './_shared/row-match/row-match'
import type { useKeptRows } from './kept-rows/kept-rows.hook'
import { strongestFirst } from './record/access-notes/access-notes'
import type { RowChange } from './record/record.access-changes.hook'

// What a record is opened for, when it is not to read it.
export type RecordTask = 'give' | 'remove'

// What the page does with people: it opens their record, also to give them an access or to remove them, and one whose
// accesses change stays where they are in the list until it asks for something else.
export function useTeamPeople({
  state,
  units,
  kept,
}: {
  state: ListState
  units: UnitRow[]
  kept: Pick<ReturnType<typeof useKeptRows>, 'hold' | 'settle' | 'mark' | 'release' | 'drop'>
}) {
  const record = useRouteDrawer('member')
  const toast = useToast()
  const [opened, setOpened] = useState<{ id: string; task: RecordTask } | null>(null)
  const [removed, setRemoved] = useState<{
    id: string
    text: string
    beside: HTMLElement | null
  } | null>(null)
  // The record open when an answer comes, which may not be the one open when it was asked for.
  const shown = useRef(record.value)
  useEffect(() => {
    shown.current = record.value
  })
  // Once their record is gone: it gives the focus back to the row that goes, and a toast raised inside it is lost with it.
  useEffect(() => {
    if (removed === null || record.value === removed.id) return
    toast({ tone: 'success', text: removed.text })
    const { beside } = removed
    // Another record opened meanwhile keeps the focus.
    if (record.value === undefined) (beside?.isConnected ? beside : pageTitle())?.focus()
    setRemoved(null)
  }, [removed, record.value, toast])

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
      setOpened(null)
      record.open(id)
    },
    // «Dar acceso…»: their record, on its accesses and with the block open.
    give(id: string) {
      setOpened({ id, task: 'give' })
      record.open(id, 'access')
    },
    // «Quitar de la empresa…»: their record, with the question over it.
    askRemoval(id: string) {
      setOpened({ id, task: 'remove' })
      record.open(id)
    },
    taskOf: (id: string) => (opened?.id === id ? opened.task : undefined),
    startChange: (id: string) => () => startChange(id),
    removed: (id: string) => (text: string) => {
      setRemoved({ id, text, beside: nameBesideRow(id) })
      kept.drop(id)
      if (shown.current === id) record.close()
    },
    lost() {
      if (record.value !== undefined) kept.release(record.value)
      record.close()
    },
  }
}
