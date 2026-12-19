import { fireEvent, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { MEMBERS, memberConfig } from './test-support/ui/sample.test-support'
import { renderList } from './toolbar/harness.test-support'

// #395, the selection of the root: the checkboxes, the bulk bar over the table and the actions that return what stays.
const build = (act: (ids: string[]) => string[] | undefined = vi.fn()) =>
  memberConfig({ select: { bulk: [{ id: 'invite', label: 'Reenviar invitación', act }] } })
const bar = () => screen.queryByRole('region', { name: 'Acciones en lote' })

it.fails('#395 no bulk bar until a row is chosen', async () => {
  await renderList({ config: build() })

  expect(bar()).toBeNull()
})

it.fails('#395 choosing rows draws the bar with the count, above the table', async () => {
  await renderList({ config: build() })

  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar Ana Pérez' }))
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar Carla Gil' }))

  const region = bar() as HTMLElement
  expect(within(region).getByRole('status').textContent).toBe('2 seleccionados')
  expect(
    Boolean(
      region.compareDocumentPosition(screen.getByRole('table')) & Node.DOCUMENT_POSITION_FOLLOWING,
    ),
  ).toBe(true)
})

it.fails('#395 the header checkbox chooses the page and a second click clears it, closing the bar', async () => {
  await renderList({ config: build() })

  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar todos' }))
  expect(within(bar() as HTMLElement).getByRole('status').textContent).toBe(
    `${MEMBERS.length} seleccionados`,
  )
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar todos' }))

  expect(bar()).toBeNull()
})

it.fails('#395 a bulk action gets the chosen ids and, returning nothing, clears the selection', async () => {
  const act = vi.fn<(ids: string[]) => string[] | undefined>()
  await renderList({ config: build(act) })
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar Ana Pérez' }))

  fireEvent.click(screen.getByRole('button', { name: 'Reenviar invitación' }))

  expect(act).toHaveBeenCalledExactlyOnceWith(['m2'])
  expect(bar()).toBeNull()
})

it.fails('#395 an action that returns ids keeps those chosen', async () => {
  await renderList({ config: build(() => ['m2']) })
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar Ana Pérez' }))
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar Carla Gil' }))

  fireEvent.click(screen.getByRole('button', { name: 'Reenviar invitación' }))

  expect(within(bar() as HTMLElement).getByRole('status').textContent).toBe('1 seleccionado')
  expect(
    (screen.getByRole('checkbox', { name: 'Seleccionar Ana Pérez' }) as HTMLInputElement).checked,
  ).toBe(true)
})

it.fails('#395 changing the query (a filter, the search) clears the selection: the list is asked again', async () => {
  await renderList({ config: build() })
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar Ana Pérez' }))

  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'ana' } })

  await vi.waitFor(() => expect(bar()).toBeNull())
})
