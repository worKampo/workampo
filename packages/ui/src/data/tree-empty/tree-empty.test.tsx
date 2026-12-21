import { render, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { TreeEmpty } from './tree-empty'

// Note #589: a tree with nothing under its root keeps the root, with the page's background, and the slot of the
// first item one level in.
it('#589 shows the root as a reference row and the slot of the first item under it', () => {
  render(
    <TreeEmpty
      label="Unidades de Northwind"
      root="Northwind"
      title="Aún no hay unidades"
      action={<button type="button">Añadir unidad</button>}
    >
      Crea sedes dentro de Northwind.
    </TreeEmpty>,
  )

  const tree = screen.getByRole('list', { name: 'Unidades de Northwind' })
  const [root, slot] = within(tree).getAllByRole('listitem')
  expect(root?.textContent).toBe('Northwind')
  expect(root?.className).toContain('bg-chrome')
  expect(
    within(slot as HTMLElement).getByRole('heading', { name: 'Aún no hay unidades' }),
  ).toBeTruthy()
  expect(slot?.textContent).toContain('Crea sedes dentro de Northwind.')
  expect(within(slot as HTMLElement).getByRole('button', { name: 'Añadir unidad' })).toBeTruthy()
})

it('#589 without an action the slot only explains', () => {
  render(
    <TreeEmpty label="Unidades" root="Northwind" title="Aún no hay unidades">
      Texto
    </TreeEmpty>,
  )

  expect(screen.queryByRole('button')).toBeNull()
})
