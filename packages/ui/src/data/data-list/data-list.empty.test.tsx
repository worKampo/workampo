import { fireEvent, render, screen, within } from '@testing-library/react'
import type { ListPage } from '@workampo/protocol/list-query'
import { useState } from 'react'
import { expect, it, vi } from 'vitest'
import { LABELS } from '../test-support/_shared/labels.test-support'
import {
  baseState,
  MEMBERS,
  type Member,
  memberConfig,
  page,
} from '../test-support/ui/_shared/sample.test-support'
import { renderList } from '../toolbar/_shared/toolbar.test-support'
import { DataList } from './data-list'
import type { ListState } from './data-list.types'

// #395, the list's edges: a page past the end, the list emptied under the focus, a click that opens a record.
const pager = () => screen.queryByRole('navigation', { name: 'Paginación' })
const none = () => screen.queryByRole('heading', { name: 'Ningún miembro coincide' })

it('#395 a page past the end (its last rows deleted) keeps the pager and asks for the last page with rows', async () => {
  const { onStateChange } = await renderList({
    data: page({ items: [], total: 120 }),
    state: baseState({ page: 4 }),
  })

  expect(none()).toBeNull()
  expect(pager()).not.toBeNull()
  expect(onStateChange).toHaveBeenCalledExactlyOnceWith(baseState({ page: 3 }))
})

it('#395 «No results» without a pager only when nothing matches (total 0)', async () => {
  const { onStateChange } = await renderList({ data: page({ items: [], total: 0 }) })

  expect(none()).not.toBeNull()
  expect(pager()).toBeNull()
  expect(onStateChange).not.toHaveBeenCalled()
})

// The page that deletes: the bulk action empties the server's page in the same click.
function DeletingPage({ q = '' }: { q?: string }) {
  const [state, setState] = useState<ListState>(baseState({ q }))
  const [data, setData] = useState<ListPage<Member>>(page())
  const remove = () => {
    setData(page({ items: [], total: 0 }))
    return undefined
  }
  const config = memberConfig({
    select: { bulk: [{ id: 'delete', label: 'Eliminar', act: remove }] },
  })

  return (
    <DataList config={config} state={state} onStateChange={setState} data={data} labels={LABELS} />
  )
}

it('#395 a bulk action that empties the list moves the focus to «No results», not to the body', async () => {
  render(<DeletingPage />)
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar todos' }))
  const action = screen.getByRole('button', { name: 'Eliminar' })
  action.focus()

  fireEvent.click(action)

  expect(none()).not.toBeNull()
  expect(document.activeElement).not.toBe(document.body)
  expect(document.activeElement?.contains(none())).toBe(true)
})

it('#395 with a search, the focus lands on the button of «No results»', async () => {
  render(<DeletingPage q="a" />)
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar todos' }))
  const action = screen.getByRole('button', { name: 'Eliminar' })
  action.focus()

  fireEvent.click(action)

  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Borrar búsqueda' }))
})

it('#395 a list that empties while the focus is elsewhere leaves the focus alone', async () => {
  const { rerender } = render(
    <DataList
      config={memberConfig()}
      state={baseState()}
      onStateChange={vi.fn()}
      data={page()}
      labels={LABELS}
    />,
  )
  screen.getByRole('searchbox').focus()

  rerender(
    <DataList
      config={memberConfig()}
      state={baseState()}
      onStateChange={vi.fn()}
      data={page({ items: [], total: 0 })}
      labels={LABELS}
    />,
  )

  expect(document.activeElement).toBe(screen.getByRole('searchbox'))
})

it('#395 a click on a row opens its record through onRowOpen', async () => {
  const onRowOpen = vi.fn()
  await renderList({ onRowOpen })
  const row = screen.getByRole('row', { name: /Ana Pérez/ })

  fireEvent.click(within(row).getAllByRole('cell')[1] as HTMLElement)

  expect(onRowOpen).toHaveBeenCalledExactlyOnceWith(
    MEMBERS.find((member) => member.name === 'Ana Pérez'),
  )
})
