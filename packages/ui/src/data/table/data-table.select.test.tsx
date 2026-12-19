import { fireEvent, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { MEMBERS, memberConfig } from '../test-support/ui/sample.test-support'
import { tooltipOf } from '../test-support/ui/sample-screen.test-support'
import { renderTable } from './table.test-support'

// #395, the selection column (components.md, «Tables and card lists»: «Seleccionar todos», «Quitar selección»).
const withSelect = () =>
  memberConfig({ select: { bulk: [{ id: 'remove', label: 'Eliminar', act: () => undefined }] } })
const IDS = MEMBERS.map((member) => member.id)

it.fails('#395 without `select` the table has no checkbox column', async () => {
  await renderTable()

  expect(screen.queryAllByRole('checkbox')).toHaveLength(0)
})

it.fails('#395 with `select` each row has a checkbox named «Seleccionar <name>» and the header one «Seleccionar todos»', async () => {
  await renderTable({ config: withSelect() })

  expect(screen.getByRole('checkbox', { name: 'Seleccionar todos' })).toBeTruthy()
  for (const member of MEMBERS)
    expect(screen.getByRole('checkbox', { name: `Seleccionar ${member.name}` })).toBeTruthy()
})

it.fails('#395 the checkbox column comes first and the sort headers skip it (never sortable)', async () => {
  await renderTable({ config: withSelect() })

  const headers = screen.getAllByRole('columnheader')
  expect(within(headers[0] as HTMLElement).getByRole('checkbox')).toBeTruthy()
  expect(headers[0]?.hasAttribute('aria-sort')).toBe(false)
})

it.fails('#395 a row checkbox adds the row to the selection', async () => {
  const { onSelectedChange } = await renderTable({ config: withSelect(), selected: ['m2'] })

  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar Carla Gil' }))

  expect(onSelectedChange).toHaveBeenCalledExactlyOnceWith(['m2', 'm4'])
})

it.fails('#395 a checked row checkbox takes the row out of the selection', async () => {
  const { onSelectedChange } = await renderTable({ config: withSelect(), selected: ['m2', 'm4'] })

  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar Ana Pérez' }))

  expect(onSelectedChange).toHaveBeenCalledExactlyOnceWith(['m4'])
})

it.fails('#395 the header checkbox chooses every row of the page', async () => {
  const { onSelectedChange } = await renderTable({ config: withSelect() })

  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar todos' }))

  expect(onSelectedChange).toHaveBeenCalledExactlyOnceWith(IDS)
})

it.fails('#395 with some chosen the header checkbox is mixed and a click clears the selection', async () => {
  const { onSelectedChange } = await renderTable({ config: withSelect(), selected: ['m1'] })
  const all = screen.getByRole('checkbox', { name: 'Seleccionar todos' }) as HTMLInputElement

  expect(all.indeterminate).toBe(true)
  fireEvent.click(all)

  expect(onSelectedChange).toHaveBeenCalledExactlyOnceWith([])
})

it.fails('#395 with every row chosen the header checkbox is checked', async () => {
  await renderTable({ config: withSelect(), selected: IDS })

  const all = screen.getByRole('checkbox', { name: 'Seleccionar todos' }) as HTMLInputElement
  expect(all.checked).toBe(true)
  expect(screen.getByRole('row', { name: /Lucía Ortega/ }).getAttribute('aria-selected')).toBe(
    'true',
  )
})

it.fails('#395 the header checkbox has the tooltip «Quitar selección» while rows are chosen', async () => {
  await renderTable({ config: withSelect(), selected: ['m3'] })

  const all = screen.getByRole('checkbox', { name: 'Seleccionar todos' })

  expect(await tooltipOf(all)).toBe('Quitar selección')
}, 15_000)
