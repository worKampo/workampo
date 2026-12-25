import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MEMBERS, memberConfig } from '../../test-support/ui/_shared/sample.test-support'
import {
  bodyRows,
  stubScreen,
  unstubScreen,
} from '../../test-support/ui/_shared/sample-screen.test-support'
import { renderTable } from '../_shared/table.test-support'

// Ticket #410: what a row offers, in a column of its own at the end (docs/design/components.md, «Actions column»).

afterEach(unstubScreen)

const config = memberConfig({
  actions: {
    label: 'Acciones',
    cell: (row) => <button type="button">Acciones de {row.name}</button>,
  },
})
const first = MEMBERS[0]?.name ?? ''

it('#410 the actions are the last column, its header only read, and each row has its own', async () => {
  await renderTable({ config })

  const headers = screen.getAllByRole('columnheader')
  expect(headers.at(-1)?.textContent).toBe('Acciones')
  expect(within(headers.at(-1) as HTMLElement).getByText('Acciones').className).toBe('sr-only')
  for (const [index, row] of bodyRows().entries())
    expect(within(row).getAllByRole('cell').at(-1)?.textContent).toBe(
      `Acciones de ${MEMBERS[index]?.name}`,
    )
})

it('#410 pressing an action does not open the row', async () => {
  const onRowOpen = vi.fn()
  await renderTable({ config, onRowOpen })

  fireEvent.click(screen.getByRole('button', { name: `Acciones de ${first}` }))

  expect(onRowOpen).not.toHaveBeenCalled()
})

it('#410 on touch each card ends with its actions', async () => {
  stubScreen('touch')
  await renderTable({ config })

  const card = screen.getAllByRole('listitem')[0] as HTMLElement
  expect(card.textContent).toBe(`Tarjeta de ${first}Acciones de ${first}`)
})

it('#410 a list with no actions has no column for them', async () => {
  await renderTable()

  expect(screen.queryByText('Acciones')).toBeNull()
})
