// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../../_shared/i18n/i18n'
import { renderApp } from '../../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../../_shared/testing/_shared/warm-app'
import { viewState, withViewsApi } from '../../_shared/saved-views/saved-views.test-support'
import { structureApi } from '../structure.page.test-support'

// Ticket #356: the views each person saves in Empresa › Estructura.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

const AREAS = {
  id: 'mine',
  name: 'Mis almacenes',
  state: viewState({ sort: 'name', f: { kind: ['area'] } }),
}

function open({
  search = '',
  hold = async () => {},
  ...views
}: { search?: string; hold?: (method: string) => Promise<void> } & NonNullable<
  Parameters<typeof withViewsApi>[1]
> = {}) {
  const api = withViewsApi(structureApi(), views)
  const { router } = renderApp({
    path: `/c/northwind/structure${search}`,
    answer: async (request) => {
      await hold(request.method)

      return api.answer(request)
    },
  })
  const address = () => Object.fromEntries(new URLSearchParams(router.state.location.searchStr))
  const sent = (method: string) => api.asked.filter((each) => each.method === method)

  return { ...api, router, address, sent }
}

const unit = (name: string) => screen.findByRole('link', { name })
const viewsButton = (name: RegExp) => screen.findByRole('button', { name })
async function choose(name: string, button = /^Vista/) {
  await userEvent.click(await viewsButton(button))
  await userEvent.click(await screen.findByRole('menuitem', { name }))
}
async function nameIt(name: string) {
  const dialog = await screen.findByRole('dialog')
  const field = within(dialog).getByRole('textbox', { name: /^Nombre de la vista/ })
  await userEvent.clear(field)
  await userEvent.type(field, name)
  await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }))

  return dialog
}

describe('the saved views of Estructura', () => {
  it('@id:companies-356-1 saves the table as it is under a name, which becomes the current view', async () => {
    const { address, sent, store } = open({ search: '?f.kind=area' })
    await unit('Almacén Norte')

    await choose('Guardar vista…')
    await nameIt('Mis almacenes')

    expect(await screen.findByText('Vista guardada')).toBeTruthy()
    expect(sent('POST')[0]?.body).toMatchObject({
      table: 'core.units',
      name: 'Mis almacenes',
      state: { f: { kind: ['area'] }, q: '' },
    })
    await waitFor(() => expect(address()).toEqual({ view: 'new-0' }))
    expect(await viewsButton(/Mis almacenes/)).toBeTruthy()
    await waitFor(() => expect(store.last).toBe('new-0'))
  })

  it('@id:companies-356-1 each saved view says how many units it shows, with its own search and without what is gone', async () => {
    open({
      items: [
        AREAS,
        { id: 'north', name: 'Lo del norte', state: viewState({ sort: 'name', q: 'norte' }) },
        { id: 'gone', name: 'Tipo que ya no está', state: viewState({ f: { kind: ['gone'] } }) },
      ],
    })
    await unit('Almacén Norte')

    await userEvent.click(await viewsButton(/^Vista/))

    const labels = (await screen.findAllByRole('menuitemradio')).map((each) => each.textContent)
    const all = labels[0]?.split(' · ')[1]
    expect(labels.slice(-3)).toEqual([
      'Mis almacenes · 1',
      'Lo del norte · 2',
      `Tipo que ya no está · ${all}`,
    ])
  })

  it('@id:companies-356-2 a name the API finds taken is said in the dialog, which stays', async () => {
    open({
      search: '?f.kind=area',
      fails: (method) => (method === 'POST' ? 'companies.view_name_taken' : undefined),
    })
    await unit('Almacén Norte')

    await choose('Guardar vista…')
    const dialog = await nameIt('Mis almacenes')

    expect(await within(dialog).findByText(/^Ya hay una vista con ese nombre/)).toBeTruthy()
  })

  it('@id:companies-356-1 saving again after an error is the same request, so it is never saved twice', async () => {
    let broken = true
    const { sent } = open({
      search: '?f.kind=area',
      fails: (method) => (method === 'POST' && broken ? 'api.unknown' : undefined),
    })
    await unit('Almacén Norte')

    await choose('Guardar vista…')
    const dialog = await nameIt('Mis almacenes')
    await waitFor(() => expect(within(dialog).getByRole('textbox').ariaInvalid).toBe('true'))
    broken = false
    await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByText('Vista guardada')).toBeTruthy()
    const [first, second] = sent('POST').map((each) => each.key)
    expect(first).toBeTruthy()
    expect(second).toBe(first)
  })

  it('@id:companies-356-1 a save that ends does not change the key of another on its way: its retry is the same request', async () => {
    const waiting: (() => void)[] = []
    let refused = false
    const { sent } = open({
      search: '?f.kind=area',
      hold: (method) =>
        method === 'POST' ? new Promise((resolve) => waiting.push(resolve)) : Promise.resolve(),
      fails: (method) => (method === 'POST' && refused ? 'api.unknown' : undefined),
    })
    await unit('Almacén Norte')
    await choose('Guardar vista…')
    const first = await nameIt('Una')
    await waitFor(() => expect(waiting).toHaveLength(1))
    await userEvent.click(within(first).getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await choose('Guardar vista…')
    const second = await nameIt('Otra')
    await waitFor(() => expect(waiting).toHaveLength(2))

    waiting[0]?.()
    await waitFor(() => expect(sent('GET')).toHaveLength(2))
    refused = true
    waiting[1]?.()
    await waitFor(() => expect(within(second).getByRole('textbox').ariaInvalid).toBe('true'))
    refused = false
    await userEvent.click(within(second).getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(waiting).toHaveLength(3))
    waiting[2]?.()

    await waitFor(() => expect(sent('POST')).toHaveLength(3))
    const [una, otra, again] = sent('POST').map((each) => each.key)
    expect(again).toBe(otra)
    expect(again).not.toBe(una)
  })

  it('@id:companies-356-4 a view that is already gone from another device leaves the menu', async () => {
    const { store } = open({ search: '?view=mine', items: [AREAS], last: 'mine' })
    await unit('Almacén Norte')
    store.items = []

    await choose('Eliminar vista')
    const dialog = await screen.findByRole('alertdialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Eliminar' }))
    expect(await within(dialog).findByText('Esta vista ya no existe.')).toBeTruthy()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }))

    await userEvent.click(await viewsButton(/^Vista/))
    expect(await screen.findByRole('menuitemradio', { name: /^Unidades activas/ })).toBeTruthy()
    expect(screen.queryByRole('menuitemradio', { name: /^Mis almacenes/ })).toBeNull()
  })

  it('@id:companies-356-3 «Guardar cambios» sends the table as it is now, and an error is told', async () => {
    let broken = true
    const { sent, address } = open({
      search: '?view=mine&q=norte',
      items: [AREAS],
      last: 'mine',
      fails: (method) => (method === 'PATCH' && broken ? 'companies.view_not_found' : undefined),
    })
    await unit('Almacén Norte')

    await choose('Guardar cambios')
    expect(await screen.findByText('Esta vista ya no existe.')).toBeTruthy()
    expect(address()).toMatchObject({ view: 'mine', q: 'norte' })
    broken = false
    await choose('Guardar cambios')

    expect(await screen.findByText('Vista guardada')).toBeTruthy()
    expect(sent('PATCH').at(-1)).toMatchObject({ id: 'mine', body: { state: { q: 'norte' } } })
    await waitFor(() => expect(address()).toEqual({ view: 'mine' }))
  })

  it('@id:companies-356-4 deleting the current view goes back to the home one', async () => {
    const { address, store } = open({ search: '?view=mine', items: [AREAS], last: 'mine' })
    await unit('Almacén Norte')

    await choose('Eliminar vista')
    const dialog = await screen.findByRole('alertdialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Eliminar' }))

    expect(await screen.findByText('Vista eliminada')).toBeTruthy()
    await waitFor(() => expect(address()).toEqual({}))
    expect(await unit('Sede Sur')).toBeTruthy()
    expect(store.items).toEqual([])
  })

  it('@id:companies-356-5 a link to a view the person does not have opens the home one, and is not remembered', async () => {
    const { sent } = open({ search: '?view=foreign', items: [AREAS], last: 'mine' })

    expect(await unit('Sede Sur')).toBeTruthy()
    expect(await viewsButton(/^Vista: Unidades activas/)).toBeTruthy()
    expect(sent('PATCH')).toEqual([])
  })

  it('@id:companies-356-6 opens in the view used last, and going back to the home one stays there', async () => {
    const { address, store } = open({ items: [AREAS], last: 'mine' })

    expect(await unit('Almacén Norte')).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Sede Sur' })).toBeNull()
    await waitFor(() => expect(address()).toEqual({ view: 'mine' }))

    await userEvent.click(await viewsButton(/Mis almacenes/))
    await userEvent.click(await screen.findByRole('menuitemradio', { name: /^Unidades activas/ }))

    expect(await unit('Sede Sur')).toBeTruthy()
    await waitFor(() => expect(store.last).toBe('active'))
    expect(address()).toEqual({})
  })

  it('@id:companies-356-6 an address that says something wins over the view used last', async () => {
    const { address } = open({ search: '?q=sur', items: [AREAS], last: 'mine' })

    expect(await unit('Sede Sur')).toBeTruthy()
    expect(address()).toEqual({ q: 'sur' })
  })

  it('@id:companies-356-6 a link to a unit opens the home view, and a search there does not replace the last one', async () => {
    const { address, sent } = open({ search: '?unit=norte', items: [AREAS], last: 'mine' })
    expect(await unit('Sede Sur')).toBeTruthy()

    await userEvent.type(screen.getByRole('searchbox'), 'sur')

    await waitFor(() => expect(address()).toMatchObject({ q: 'sur' }))
    expect(sent('PATCH')).toEqual([])
  })

  for (const [what, search] of [
    ['a page size', { pageSize: '100' }],
    ['some columns', { cols: 'name,kind' }],
  ] as const)
    it(`@id:companies-356-6 an address with only ${what} wins over the view used last`, async () => {
      const { address, sent } = open({
        search: `?${new URLSearchParams(search)}`,
        items: [AREAS],
        last: 'mine',
      })

      expect(await unit('Sede Sur')).toBeTruthy()
      expect(address()).toEqual(search)
      expect(sent('PATCH')).toEqual([])
    })

  it('@id:companies-356-7 a view with a type that is gone opens with the rest', async () => {
    const aged = { ...AREAS, state: viewState({ q: 'sur', f: { kind: ['gone'], team: ['x'] } }) }
    open({ search: '?view=mine', items: [aged] })

    expect(await unit('Sede Sur')).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Almacén Norte' })).toBeNull()
  })

  it('@id:companies-356-8 with no room for another, «Guardar vista…» is off and says why', async () => {
    open({ search: '?q=sur', items: [AREAS], full: true })
    await unit('Sede Sur')
    await userEvent.click(await viewsButton(/^Vista/))

    const save = await screen.findByRole('menuitem', { name: 'Guardar vista…' })
    expect(save.getAttribute('aria-disabled')).toBe('true')
    await userEvent.hover(save)
    expect(
      (await screen.findAllByText('Has llegado al máximo de vistas guardadas de esta tabla'))[0],
    ).toBeTruthy()
  })

  it('without the saved views the page goes on with the predefined ones', async () => {
    open({ fails: (method) => (method === 'GET' ? 'api.unknown' : undefined) })

    expect(await unit('Sede Sur')).toBeTruthy()
    await userEvent.click(await viewsButton(/^Vista/))
    expect(await screen.findByRole('menuitemradio', { name: /^Unidades activas/ })).toBeTruthy()
    expect(screen.queryByRole('menuitem', { name: 'Guardar vista…' })).toBeNull()
  })
})
