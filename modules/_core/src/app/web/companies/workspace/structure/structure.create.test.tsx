// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../_shared/i18n/i18n'
import { problem, renderApp } from '../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../_shared/testing/_shared/warm-app'
import { structureApi } from './structure.page.test-support'

// Ticket #73: «Nueva unidad», from the page to the answer of the API.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

// The page, with what was sent to create; `created` answers it.
function open(
  created: (body: unknown) => Response = () => Response.json({ id: 'new' }),
  limit?: () => Response,
) {
  const sent: unknown[] = []
  const answer = structureApi(limit && { limit })
  renderApp({
    path: '/c/northwind/structure',
    answer: async (request) => {
      if (request.method !== 'POST' || !request.url.endsWith('/units')) return answer(request)
      const body = await request.json()
      sent.push(body)

      return created(body)
    },
  })

  return sent
}

async function chooseInMenu(name: string, item: string) {
  await userEvent.click(await screen.findByRole('button', { name: `Acciones de ${name}` }))
  await userEvent.click(await screen.findByRole('menuitem', { name: item }))
}
const choosePlace = async (name: RegExp) =>
  userEvent.click(await screen.findByRole('menuitemradio', { name }))
const drawerOf = () => screen.findByRole('dialog', { name: 'Nueva unidad' })
const shownForm = async () => {
  const drawer = await drawerOf()
  await within(drawer).findByRole('textbox', { name: 'Nombre' })

  return drawer
}
const nameIn = (drawer: HTMLElement) =>
  within(drawer).getByRole<HTMLInputElement>('textbox', { name: 'Nombre' })

const TAKEN = 'Ya hay una unidad con ese nombre en el mismo sitio.'

describe('creating a unit', () => {
  it('@id:companies-73-4 a name taken in Sede Norte is said in the drawer, and inside Sede Sur it is created', async () => {
    const sent = open((body) =>
      (body as { parentId: string }).parentId === 'norte'
        ? problem({ status: 409, code: 'companies.unit_name_taken' })
        : Response.json({ id: 'new' }),
    )
    await chooseInMenu('Sede Norte', 'Añadir unidad dentro')
    const drawer = await shownForm()
    await userEvent.type(nameIn(drawer), 'almacén norte')
    await userEvent.type(within(drawer).getByRole('combobox', { name: 'Tipo' }), 'Área')
    const create = within(drawer).getByRole('button', { name: 'Crear unidad' })

    await userEvent.click(create)

    expect(await within(drawer).findByText(TAKEN)).toBeTruthy()
    expect(nameIn(drawer).value).toBe('almacén norte')
    expect(screen.queryByText('Unidad creada')).toBeNull()

    await userEvent.click(within(drawer).getByLabelText('Dentro de'))
    await choosePlace(/Sede Sur/)
    await userEvent.click(create)

    expect(await screen.findByText('Unidad creada')).toBeTruthy()
    expect(sent).toMatchObject([
      { parentId: 'norte', name: 'almacén norte' },
      { parentId: 'sur', name: 'almacén norte' },
    ])
  })

  it('@id:companies-73-5 closing with a name written asks first: it can be kept, or discarded without creating', async () => {
    const sent = open()
    await userEvent.click(await screen.findByRole('button', { name: 'Nueva unidad' }))
    const drawer = await shownForm()
    await userEvent.type(nameIn(drawer), 'Almacén Este')
    const close = () => userEvent.click(within(drawer).getByRole('button', { name: 'Cerrar' }))
    const question = () => screen.findByRole('alertdialog', { name: '¿Descartar los cambios?' })

    await close()
    await userEvent.click(within(await question()).getByRole('button', { name: 'Seguir editando' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(nameIn(await drawerOf()).value).toBe('Almacén Este')

    await close()
    await userEvent.click(within(await question()).getByRole('button', { name: 'Descartar' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(sent).toEqual([])
  })
})

describe('the places the company may have', () => {
  const openNew = async () =>
    userEvent.click(await screen.findByRole('button', { name: 'Nueva unidad' }))
  const answering = (used: number, max: number | null) => () => Response.json({ used, max })

  it('@id:companies-827-4 at the limit the notice goes instead of the form', async () => {
    open(undefined, answering(200, 200))
    await openNew()
    const drawer = within(await drawerOf())

    expect(
      await drawer.findByText('Has llegado al límite: tu empresa tiene 200 lugares.'),
    ).toBeTruthy()
    expect(drawer.queryByRole('textbox')).toBeNull()
    expect(drawer.queryByRole('button', { name: 'Crear unidad' })).toBeNull()
  })

  it('@id:companies-827-4 before the limit nothing is said of it', async () => {
    open(undefined, answering(199, 200))
    await openNew()
    const drawer = within(await shownForm())

    expect(drawer.queryByText(/Has llegado al límite/)).toBeNull()
  })

  it('without the limit the form opens, and what was written stays when the API refuses', async () => {
    open(
      () => problem({ status: 409, code: 'companies.places_limit' }),
      () => problem({ status: 403, code: 'companies.forbidden' }),
    )
    await openNew()
    const drawer = await shownForm()
    await userEvent.type(nameIn(drawer), 'Sede Este')
    await userEvent.type(within(drawer).getByRole('combobox', { name: 'Tipo' }), 'Sede')
    await userEvent.click(within(drawer).getByRole('button', { name: 'Crear unidad' }))

    expect(await screen.findByText('Tu empresa ha llegado al límite de lugares.')).toBeTruthy()
    expect(nameIn(drawer).value).toBe('Sede Este')
  })
})

describe('the company as a place', () => {
  const COMPANY = 'Northwind Logistics (toda la empresa)'

  it('@id:companies-589-2 is picked as «toda la empresa» in «Dentro de»', async () => {
    open()
    await chooseInMenu('Sede Norte', 'Añadir unidad dentro')
    const place = within(await shownForm()).getByLabelText('Dentro de')
    expect(place.textContent).not.toContain(COMPANY)

    await userEvent.click(place)
    await choosePlace(/Northwind Logistics/)

    expect(place.textContent).toContain(COMPANY)
  })

  it('@id:companies-589-2 is picked as «toda la empresa» in «Nuevo lugar»', async () => {
    open()
    await chooseInMenu('Almacén Norte', 'Mover…')
    const dialog = await screen.findByRole('dialog', { name: 'Mover Almacén Norte' })
    const place = within(dialog).getByRole('button', { name: 'Nuevo lugar' })

    await userEvent.click(place)
    await choosePlace(/Northwind Logistics/)

    expect(place.textContent).toContain(COMPANY)
  })
})
