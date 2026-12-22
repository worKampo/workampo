import { screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { baseState, MEMBERS, memberConfig } from '../../test-support/ui/_shared/sample.test-support'
import { bodyRows, rowOf } from '../../test-support/ui/_shared/sample-screen.test-support'
import { renderTable } from '../_shared/table.test-support'

// #395, «La fila que se quedan tras crear o editar» (comentario de #349): a kept row is a row id; its record is in the
// page's items (the cache holds what the server returned). Contract of the marks: a kept row flashes (`data-flash`,
// absent while `holdFlash`), one that no longer matches has the amber `bg-warn-bg` and its note under the name; a row
// folding out after a delete has `data-removing`.
const order = () => bodyRows().map((row) => within(row).getAllByRole('cell')[0]?.textContent)
const NAMES = MEMBERS.map((member) => member.name)
const note = (row: HTMLElement) => within(row).queryByText(/No coincide con/)?.textContent ?? null

it('#395 a fresh row goes first on the page, the rest keep their order', async () => {
  await renderTable({ kept: { fresh: ['m4'], changed: [] } })

  expect(order().slice(0, 1)).toEqual([expect.stringContaining('Carla Gil')])
  expect(order().map((name) => name?.replace(/No coincide.*/, ''))).toEqual([
    'Carla Gil',
    ...NAMES.filter((name) => name !== 'Carla Gil'),
  ])
})

it('#395 a changed row stays in its place', async () => {
  await renderTable({ kept: { fresh: [], changed: ['m4'] } })

  expect(order()).toEqual(NAMES)
})

it('#395 a kept row that still matches has no off mark and no amber', async () => {
  await renderTable({
    state: baseState({ f: { role: ['member'] } }),
    kept: { fresh: [], changed: ['m4'] },
  })

  const row = rowOf('Carla Gil')
  expect(note(row)).toBeNull()
  expect(row.className).not.toContain('bg-warn-bg')
})

it('#395 a kept row that no longer matches the filters stays, amber, with «No coincide con los filtros» under the name', async () => {
  await renderTable({
    state: baseState({ f: { role: ['owner'] } }),
    kept: { fresh: [], changed: ['m4'] },
  })

  const row = rowOf('Carla Gil')
  expect(row.className).toContain('bg-warn-bg')
  expect(note(row)).toBe('No coincide con los filtros')
  expect(within(row).getAllByRole('cell')[0]?.textContent).toContain('Carla Gil')
})

it('#395 a kept row that no longer matches the search says «No coincide con la búsqueda»', async () => {
  await renderTable({
    state: baseState({ q: 'Lucía' }),
    kept: { fresh: ['m4'], changed: [] },
  })

  const row = rowOf('Carla Gil')
  expect(row.className).toContain('bg-warn-bg')
  expect(note(row)).toBe('No coincide con la búsqueda')
})

it('#395 the filters are named before the search when neither matches', async () => {
  await renderTable({
    state: baseState({ q: 'Lucía', f: { role: ['owner'] } }),
    kept: { fresh: [], changed: ['m4'] },
  })

  expect(note(rowOf('Carla Gil'))).toBe('No coincide con los filtros')
})

it('#395 a row that is not kept never gets the mark, even if it would not match', async () => {
  await renderTable({
    state: baseState({ f: { role: ['owner'] } }),
    kept: { fresh: [], changed: [] },
  })

  for (const row of bodyRows()) {
    expect(row.className).not.toContain('bg-warn-bg')
    expect(note(row)).toBeNull()
  }
})

it('#395 only the kept rows flash', async () => {
  await renderTable({ kept: { fresh: ['m4'], changed: ['m2'] } })

  expect(rowOf('Carla Gil').getAttribute('data-flash')).toBe('true')
  expect(rowOf('Ana Pérez').getAttribute('data-flash')).toBe('true')
  expect(rowOf('Bruno Díaz').hasAttribute('data-flash')).toBe(false)
})

it("#395 the flash waits while a record's drawer is open (holdFlash) and starts when it closes", async () => {
  const { update } = await renderTable({ kept: { fresh: [], changed: ['m2'] }, holdFlash: true })
  expect(screen.getAllByRole('row').some((row) => row.hasAttribute('data-flash'))).toBe(false)

  update({ holdFlash: false })

  expect(rowOf('Ana Pérez').getAttribute('data-flash')).toBe('true')
})

it('#395 a row folding out after a delete is marked as removing', async () => {
  await renderTable({ removing: ['m3'] })

  expect(rowOf('Bruno Díaz').getAttribute('data-removing')).toBe('true')
  expect(rowOf('Ana Pérez').hasAttribute('data-removing')).toBe(false)
})

it("#395 a kept row is judged by the group's `test` when it has one: a period that holds does not mark it", async () => {
  await renderTable({
    config: memberConfig({ manyGroups: true }),
    state: baseState({ f: { period: ['7d'] } }),
    kept: { fresh: [], changed: ['m4'] },
  })

  expect(note(rowOf('Carla Gil'))).toBeNull()
})

it('#395 a selected kept row gets no flash and no amber: the selection wins', async () => {
  await renderTable({
    config: memberConfig({
      select: { bulk: [{ id: 'x', label: 'Eliminar', act: () => undefined }] },
    }),
    state: baseState({ f: { role: ['owner'] } }),
    kept: { fresh: [], changed: ['m4'] },
    selected: ['m4'],
  })

  const row = rowOf('Carla Gil')
  expect(row.className).not.toContain('bg-warn-bg')
  expect(row.className).not.toContain('row-flash')
  expect(row.hasAttribute('data-flash')).toBe(false)
})
