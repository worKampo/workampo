import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { stubScreen, unstubScreen } from '../test-support/ui/_shared/sample-screen.test-support'
import { Matrix } from './matrix'
import { MatrixList } from './matrix.list'

afterEach(unstubScreen)

function renderMatrix(onColumnChange = vi.fn(), column = 'admin') {
  render(
    <Matrix
      labels={{ rows: 'Qué puede hacer', columns: 'Rol', yes: 'Sí', no: 'No' }}
      columns={[
        { id: 'admin', name: 'Administrador', description: 'Gestiona a las personas.' },
        { id: 'viewer', name: 'Lector', description: 'Ve lo que hay.' },
      ]}
      groups={[
        {
          id: 'team',
          name: 'Equipo',
          rows: [
            {
              id: 'invite',
              label: 'Invitar',
              note: 'Solo los roles que tiene.',
              cells: { admin: { text: 'En su unidad' }, viewer: 'no' },
            },
            { id: 'leave', label: 'Salir', cells: { admin: 'yes', viewer: 'yes' } },
          ],
        },
      ]}
      column={column}
      onColumnChange={onColumnChange}
    />,
  )

  return onColumnChange
}

it('@id:companies-408-1 on desktop is a table with every column, its rows under their group', () => {
  renderMatrix()

  const table = screen.getByRole('table', { name: 'Qué puede hacer' })
  const heads = within(table).getAllByRole('columnheader')
  expect(heads.map((head) => head.textContent)).toEqual([
    'Qué puede hacer',
    'Administrador',
    'Lector',
  ])
  expect(within(table).getByText('Equipo').getAttribute('scope')).toBe('rowgroup')
  const invite = within(table).getByRole('row', { name: /Invitar/ })
  expect(within(invite).getByText('Solo los roles que tiene.')).toBeTruthy()
  expect(within(invite).getByText('En su unidad')).toBeTruthy()
  expect(within(invite).getByRole('img', { name: 'No' })).toBeTruthy()
  expect(screen.queryByRole('radiogroup')).toBeNull()
})

it('@id:companies-408-3 on touch shows the chosen column alone, and choosing another one tells the page', () => {
  stubScreen('touch')

  const onColumnChange = renderMatrix()

  expect(screen.queryByRole('table')).toBeNull()
  const chosen = screen.getByRole('radio', { name: 'Administrador' })
  expect(chosen.getAttribute('aria-checked')).toBe('true')
  expect(screen.getByText('Gestiona a las personas.')).toBeTruthy()
  const team = screen.getByRole('region', { name: 'Equipo' })
  const [invite, leave] = within(team).getAllByRole('listitem')
  expect(invite?.textContent).toBe('InvitarEn su unidadSolo los roles que tiene.')
  expect(within(leave as HTMLElement).getByRole('img', { name: 'Sí' })).toBeTruthy()
  fireEvent.click(screen.getByRole('radio', { name: 'Lector' }))
  expect(onColumnChange).toHaveBeenCalledWith('viewer')
})

it('@id:companies-752-1 on touch a row that the chosen column does not allow has no note', () => {
  stubScreen('touch')

  renderMatrix(vi.fn(), 'viewer')

  const [invite] = screen.getAllByRole('listitem')
  expect(within(invite as HTMLElement).getByRole('img', { name: 'No' })).toBeTruthy()
  expect(invite?.textContent).toBe('Invitar')
})

it('@id:companies-732-1 one column on its own is a list per group, titled under what holds it', () => {
  render(
    <MatrixList
      labels={{ rows: 'Qué puede hacer', columns: 'Rol', yes: 'Sí', no: 'No' }}
      groups={[
        {
          id: 'team',
          name: 'Equipo',
          rows: [{ id: 'invite', label: 'Invitar', cells: { viewer: 'no' } }],
        },
      ]}
      column="viewer"
      heading="h3"
    />,
  )

  expect(screen.getByRole('heading', { level: 3, name: 'Equipo' })).toBeTruthy()
  const team = screen.getByRole('region', { name: 'Equipo' })
  expect(within(team).getByRole('img', { name: 'No' })).toBeTruthy()
  expect(screen.queryByRole('radiogroup')).toBeNull()
})
