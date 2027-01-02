import { act, fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { memberConfig } from '../../test-support/ui/_shared/sample.test-support'
import { renderList } from '../../toolbar/_shared/toolbar.test-support'

// Ticket #336: «Imprimir las marcadas», a common action of the bulk bar.
const sheet = () => document.querySelector<HTMLElement>('[data-print-sheet]')
const config = memberConfig({ select: { bulk: [], print: { title: 'Equipo' } } })
// What the browser's dialog would print: the sheet has to be there by then.
const print = vi.fn<() => void>()

beforeEach(() => {
  print.mockReset()
  vi.stubGlobal('print', print)
})

async function printTwo() {
  await renderList({ config })
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar Ana Pérez' }))
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar Carla Gil' }))
  fireEvent.click(screen.getByRole('button', { name: 'Imprimir las marcadas' }))
}

it('#336 prints only the chosen rows, with the columns in sight, under their title', async () => {
  let printed = ''
  print.mockImplementation(() => {
    printed = sheet()?.textContent ?? ''
  })

  await printTwo()

  expect(print).toHaveBeenCalledOnce()
  expect(printed).toContain('Equipo2 miembros · 2 ene 2027, 10:30')
  const rows = within(sheet() as HTMLElement).getAllByRole('row', { hidden: true })
  expect(rows.map((row) => row.firstElementChild?.textContent)).toEqual([
    'Nombre',
    'Ana Pérez',
    'Carla Gil',
  ])
  expect(rows[0]?.textContent).not.toContain('Correo')
})

it('#336 once the dialog closes the sheet goes and the rows stay chosen', async () => {
  await printTwo()

  act(() => {
    window.dispatchEvent(new Event('afterprint'))
  })

  expect(sheet()).toBeNull()
  expect(screen.getByRole('status').textContent).toBe('2 seleccionados')
})

it('#336 a list that does not ask for it has no print button', async () => {
  await renderList({ config: memberConfig({ select: { bulk: [] } }) })

  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar Ana Pérez' }))

  expect(screen.queryByRole('button', { name: 'Imprimir las marcadas' })).toBeNull()
})
