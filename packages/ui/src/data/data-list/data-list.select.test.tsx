import { fireEvent, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { MEMBERS, memberConfig } from '../test-support/ui/_shared/sample.test-support'
import { renderList } from '../toolbar/_shared/toolbar.test-support'

// #395, the selection of the root: the checkboxes, the bulk bar over the table and the actions that return what stays.
const build = (act: (ids: string[]) => string[] | undefined = vi.fn()) =>
  memberConfig({ select: { bulk: [{ id: 'invite', label: 'Reenviar invitación', act }] } })
const bar = () => screen.queryByRole('region', { name: 'Acciones en lote' })

it('#395 no bulk bar until a row is chosen', async () => {
  await renderList({ config: build() })

  expect(bar()).toBeNull()
})

it('#395 choosing rows draws the bar with the count, above the table', async () => {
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

it('#395 the header checkbox chooses the page and a second click clears it, closing the bar', async () => {
  await renderList({ config: build() })

  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar todos' }))
  expect(within(bar() as HTMLElement).getByRole('status').textContent).toBe(
    `${MEMBERS.length} seleccionados`,
  )
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar todos' }))

  expect(bar()).toBeNull()
})

it('#395 a bulk action gets the chosen ids and, returning nothing, clears the selection', async () => {
  const act = vi.fn<(ids: string[]) => string[] | undefined>()
  await renderList({ config: build(act) })
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar Ana Pérez' }))

  fireEvent.click(screen.getByRole('button', { name: 'Reenviar invitación' }))

  expect(act).toHaveBeenCalledExactlyOnceWith(['m2'])
  expect(bar()).toBeNull()
})

it('#395 an action that returns ids keeps those chosen', async () => {
  await renderList({ config: build(() => ['m2']) })
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar Ana Pérez' }))
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar Carla Gil' }))

  fireEvent.click(screen.getByRole('button', { name: 'Reenviar invitación' }))

  expect(within(bar() as HTMLElement).getByRole('status').textContent).toBe('1 seleccionado')
  expect(
    (screen.getByRole('checkbox', { name: 'Seleccionar Ana Pérez' }) as HTMLInputElement).checked,
  ).toBe(true)
})

it('#395 changing the query (a filter, the search) clears the selection: the list is asked again', async () => {
  await renderList({ config: build() })
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar Ana Pérez' }))

  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'ana' } })

  await vi.waitFor(() => expect(bar()).toBeNull())
})

it('#395 choosing the first row keeps the focus on its checkbox while the bar appears', async () => {
  await renderList({ config: build() })
  const ana = screen.getByRole('checkbox', { name: 'Seleccionar Ana Pérez' })
  ana.focus()

  fireEvent.click(ana)

  expect(bar()).not.toBeNull()
  expect(document.activeElement).toBe(ana)
})

it('#395 an action that clears the selection leaves the focus on the table, not on the body', async () => {
  await renderList({ config: build() })
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar Ana Pérez' }))
  const action = screen.getByRole('button', { name: 'Reenviar invitación' })
  action.focus()

  fireEvent.click(action)

  expect(bar()).toBeNull()
  expect(document.activeElement).toBe(screen.getByRole('checkbox', { name: 'Seleccionar todos' }))
})

it('#395 the list opens with the ids of `select.start` chosen, until the first query change', async () => {
  const config = memberConfig({ select: { bulk: build().select?.bulk ?? [], start: ['m2'] } })
  await renderList({ config })

  expect(within(bar() as HTMLElement).getByRole('status').textContent).toBe('1 seleccionado')
  expect(
    (screen.getByRole('checkbox', { name: 'Seleccionar Ana Pérez' }) as HTMLInputElement).checked,
  ).toBe(true)

  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'ana' } })

  await vi.waitFor(() => expect(bar()).toBeNull())
})

it('#395 a query change drops the selection for good: going back to the old query does not bring it back', async () => {
  await renderList({ config: build() })
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar Ana Pérez' }))

  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'ana' } })
  await vi.waitFor(() => expect(bar()).toBeNull())
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } })

  await vi.waitFor(() =>
    expect(
      (screen.getByRole('checkbox', { name: 'Seleccionar Ana Pérez' }) as HTMLInputElement).checked,
    ).toBe(false),
  )
  expect(bar()).toBeNull()
})
