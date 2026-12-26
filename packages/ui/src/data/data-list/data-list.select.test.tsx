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

// #411: an action that asks the server.
function waiting() {
  let end: (stays?: string[]) => void = () => {}
  const act = vi.fn(
    () =>
      new Promise<string[] | undefined>((resolve) => {
        end = resolve
      }),
  )
  const config = memberConfig({
    select: { bulk: [{ id: 'renew', label: 'Renovar enlace', act }] },
  })

  return { act, config, end: (stays?: string[]) => end(stays) }
}
const renew = () => screen.getByRole('button', { name: 'Renovar enlace' })
const chosen = (name: string) =>
  (screen.getByRole('checkbox', { name: `Seleccionar ${name}` }) as HTMLInputElement).checked

it('#411 while an action waits its button says so and is not repeated; then what it returns stays chosen', async () => {
  const { act, config, end } = waiting()
  await renderList({ config })
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar Ana Pérez' }))
  fireEvent.click(renew())

  expect(renew().getAttribute('aria-busy')).toBe('true')
  fireEvent.click(renew())
  expect(act).toHaveBeenCalledOnce()
  // Chosen meanwhile: the action does not know of it, so it stays.
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar Carla Gil' }))
  end()

  await vi.waitFor(() => expect(chosen('Ana Pérez')).toBe(false))
  expect(chosen('Carla Gil')).toBe(true)
  expect(renew().getAttribute('aria-busy')).toBeNull()
})

it('#411 an action that ends after another query leaves what is chosen there, also back in its own', async () => {
  const { config, end } = waiting()
  await renderList({ config })
  const ana = () => screen.getByRole('checkbox', { name: 'Seleccionar Ana Pérez' })
  const search = async (text: string) => {
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: text } })
    await vi.waitFor(() => expect(bar()).toBeNull())
  }
  fireEvent.click(ana())
  fireEvent.click(renew())
  await search('ana')
  fireEvent.click(ana())
  await search('')
  fireEvent.click(ana())

  end()
  await new Promise((resolve) => setTimeout(resolve))

  expect(chosen('Ana Pérez')).toBe(true)
})

it('#411 an action that ends after another query chooses nothing there', async () => {
  const { config, end } = waiting()
  await renderList({ config })
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar Ana Pérez' }))
  fireEvent.click(renew())
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'ana' } })
  await vi.waitFor(() => expect(bar()).toBeNull())

  end(['m2'])
  await new Promise((resolve) => setTimeout(resolve))

  expect(bar()).toBeNull()
})
