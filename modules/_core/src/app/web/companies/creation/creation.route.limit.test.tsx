import { cleanup, configure, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../_shared/i18n/i18n'
import { problem, renderApp } from '../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../_shared/testing/_shared/warm-app'
import { companiesApi, createButton, nameField } from './creation.route.test-support'

// Ticket #827: the companies a person may own, on the creation screen.

// The first visit downloads the lazy screen and its translations; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

const open = (api: Parameters<typeof companiesApi>[0]) =>
  renderApp({ path: '/companies/new', answer: companiesApi({ name: 'Ana', ...api }) })

const LIMIT = 'Has llegado al límite: ya tienes 2 empresas en propiedad.'

describe('creating a company at the limit of those a person may own', () => {
  it('@id:companies-827-4 the notice goes instead of the form, with the way back', async () => {
    const { router } = open({ limit: () => Response.json({ used: 2, max: 2 }) })

    expect(await screen.findByText(LIMIT)).toBeTruthy()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Crear empresa' })).toBeNull()
    await userEvent.click(screen.getByRole('link', { name: 'Volver a mis empresas' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Elige una empresa' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/companies')
  })

  it('@id:companies-829-5 more companies are asked for by the person, and the way back stays', async () => {
    const limit = { used: 2, max: 2, request: null as unknown }
    const sent: unknown[] = []
    const api = companiesApi({ name: 'Ana', limit: () => Response.json(limit) })
    renderApp({
      path: '/companies/new',
      answer: async (request) => {
        if (new URL(request.url).pathname !== '/api/requests') return api(request)
        sent.push(await request.json())
        const at = new Date().toISOString()
        limit.request = { status: 'waiting', at, by: { name: 'Ana', isMe: true } }

        return Response.json({ request: limit.request }, { status: 201 })
      },
    })
    await userEvent.click(await screen.findByRole('button', { name: 'Pedir más' }))
    await userEvent.type(screen.getByLabelText('¿Cuántas empresas necesitas en total?'), '5')
    await userEvent.click(screen.getByRole('button', { name: 'Enviar petición' }))

    expect(await screen.findByText('Ya pediste más hoy.')).toBeTruthy()
    expect(sent).toEqual([{ key: 'core.max-owned', asked: 5, purpose: '' }])
    expect(screen.getByRole('link', { name: 'Volver a mis empresas' })).toBeTruthy()
  })

  it('@id:companies-827-4 before the limit nothing is said of it', async () => {
    open({ limit: () => Response.json({ used: 1, max: 2 }) })

    await nameField()

    expect(screen.queryByText(/Has llegado al límite/)).toBeNull()
  })

  it('without the limit the form opens, and says why when the API refuses', async () => {
    open({
      limit: () => problem({ status: 400, code: 'api.invalid_request' }),
      create: () => problem({ status: 409, code: 'companies.owned_limit' }),
    })

    await userEvent.type(await nameField(), 'Northwind Logistics')
    await screen.findByText(/^Disponible/)
    await userEvent.click(createButton())

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Has llegado al límite de empresas en propiedad.',
    )
  })
})
