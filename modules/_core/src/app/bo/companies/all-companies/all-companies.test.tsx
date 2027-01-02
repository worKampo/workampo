// @vitest-environment-options {"jsdom":{"url":"https://bo.test/"}}

import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../web/_shared/i18n/i18n'
import { renderBackoffice } from '../../_shared/testing/_shared/render-backoffice'

// The first visit downloads the lazy screen and its texts; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

afterEach(cleanup)

const northwind = {
  id: 'c1',
  altKey: 'NW1',
  name: 'Northwind Logistics',
  slug: 'northwind',
  state: 'active',
  people: 8,
  asksMore: false,
  createdAt: '2026-10-28T10:00:00.000Z',
  owner: { id: 'u0', name: 'Lucía Ortega', email: 'lucia@example.com' },
}
const orphan = {
  ...northwind,
  id: 'c2',
  altKey: 'OR2',
  name: 'Sol Bakery',
  slug: 'sol',
  asksMore: true,
  owner: null,
}

const people = Array.from({ length: 8 }, (_, at) => ({
  id: `u${at}`,
  name: `Persona ${at}`,
  email: `p${at}@example.com`,
  isSuspended: at === 1,
  roleKey: at === 0 ? 'owner' : 'member',
}))

const counts = {
  state: { active: 2, deleting: 0 },
  created: { week: 1 },
  people: { alone: 0, team: 2 },
  asks: { more: 1 },
}

// The backoffice's API with two companies; `asked` is every search the list made.
function companiesApi({ fails = false }: { fails?: boolean } = {}) {
  const asked: URLSearchParams[] = []
  const answer = (request: Request) => {
    const { pathname, searchParams } = new URL(request.url)
    if (pathname === '/api/me')
      return Response.json({ id: 'u1', email: 'ana@example.com', name: 'Ana', role: 'support' })
    if (pathname === '/api/companies') {
      asked.push(searchParams)
      return fails
        ? Response.json({ status: 400, code: 'companies.invalid_request' }, { status: 400 })
        : Response.json({ items: [northwind, orphan], total: 2, counts })
    }
    if (pathname === '/api/companies/NW1')
      return Response.json({ ...northwind, language: 'ca', people })

    return Response.json({ status: 404, code: 'companies.not_found' }, { status: 404 })
  }

  return { asked, answer }
}

describe('Clientes › Empresas', () => {
  it('@id:companies-336-1 shows each company with its owner and state, and the figures', async () => {
    const { answer } = companiesApi()
    renderBackoffice({ path: '/companies', answer })

    const link = await screen.findByRole('link', { name: 'Northwind Logistics' })
    expect(link.getAttribute('href')).toContain('company=NW1')
    expect(screen.getByText('/c/northwind')).toBeTruthy()
    expect(screen.getByText('lucia@example.com')).toBeTruthy()
    expect(screen.getByText('Sin propietario')).toBeTruthy()

    expect(
      screen.getByRole('button', { name: 'Piden más 1 · Nuevas 1 · Activas 2 · Todas 2' }),
    ).toBeTruthy()
  })

  it('@id:companies-336-2 the address of a view and a search is what the list asks for', async () => {
    const { asked, answer } = companiesApi()
    renderBackoffice({ path: '/companies?view=new&q=north', answer })

    await screen.findByRole('link', { name: /Northwind/ })

    expect(asked[0]?.get('q')).toBe('north')
    expect(asked[0]?.get('f.created')).toBe('week')
  })

  it('who asks for more says so in its row, and has its own view', async () => {
    const { asked, answer } = companiesApi()
    renderBackoffice({ path: '/companies?view=asking', answer })

    const row = (await screen.findByRole('link', { name: 'Sol Bakery' })).closest('tr')
    const other = screen.getByRole('link', { name: 'Northwind Logistics' }).closest('tr')
    if (!row || !other) throw new Error('No row')

    expect(asked[0]?.get('f.asks')).toBe('more')
    expect(within(row).getByText('Pide más')).toBeTruthy()
    expect(within(other).queryByText('Pide más')).toBeNull()
  })

  it('choosing a company does not open its record, and offers to print it', async () => {
    const { answer } = companiesApi()
    const { router } = renderBackoffice({ path: '/companies', answer })

    await userEvent.click(
      await screen.findByRole('checkbox', { name: 'Seleccionar Northwind Logistics' }),
    )

    expect(screen.getByRole('button', { name: 'Imprimir las marcadas' })).toBeTruthy()
    expect(router.state.location.search).toEqual({})
  })

  it('@id:companies-336-3 the record shows the owner, and five of its eight people until asked for more', async () => {
    const { answer } = companiesApi()
    const { router } = renderBackoffice({ path: '/companies', answer })

    await userEvent.click(await screen.findByRole('link', { name: 'Northwind Logistics' }))
    const record = await screen.findByRole('dialog', { name: /Northwind Logistics/ })
    expect(await within(record).findByText('Català')).toBeTruthy()
    expect(within(record).getByText('Lucía Ortega')).toBeTruthy()
    expect(router.state.location.search).toEqual({ company: 'NW1' })

    await userEvent.click(within(record).getByRole('tab', { name: 'Personas (8)' }))
    expect(within(record).getAllByText(/^Persona \d$/)).toHaveLength(5)
    await userEvent.click(within(record).getByRole('button', { name: 'Ver 3 más' }))
    expect(within(record).getAllByText(/^Persona \d$/)).toHaveLength(8)
    expect(within(record).queryByRole('combobox')).toBeNull()

    await userEvent.type(within(record).getByRole('searchbox'), 'p7@')
    await waitFor(() => expect(within(record).getAllByText(/^Persona \d$/)).toHaveLength(1))
  })

  it('@id:access-342-5 its owner and its people lead to Usuarios, with only those of the company', async () => {
    const { answer } = companiesApi()
    const { router } = renderBackoffice({ path: '/companies?company=NW1&pane=people', answer })
    const record = await screen.findByRole('dialog', { name: /Northwind Logistics/ })

    const people = await within(record).findByRole('link', { name: 'Ver las 8 en Usuarios' })
    const owner = screen.getByRole('link', { name: 'Lucía Ortega', hidden: true })

    expect(people.getAttribute('href')).toBe('/users?f.company=c1')
    expect(owner.getAttribute('href')).toBe('/users?f.company=c1&user=u0')

    await userEvent.click(people)
    expect(router.state.location.pathname).toBe('/users')
    // Left loading, the router's timer fires once jsdom is gone.
    await waitFor(() => expect(router.state.status).toBe('idle'))
  })

  it('the address of a company that does not exist says so, over the list', async () => {
    const { answer } = companiesApi()
    renderBackoffice({ path: '/companies?company=NONE', answer })

    const record = await screen.findByRole('dialog')

    expect(await within(record).findByText(/404/)).toBeTruthy()
  })

  it('a list that does not load says so and can be asked again', async () => {
    const { answer } = companiesApi({ fails: true })
    renderBackoffice({ path: '/companies', answer })

    expect(await screen.findByText('No se ha podido cargar la lista de empresas.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy()
  })

  it('the record of the address opens also when the list does not load', async () => {
    const { answer } = companiesApi({ fails: true })
    renderBackoffice({ path: '/companies?company=NW1', answer })

    const record = await screen.findByRole('dialog', { name: /Northwind Logistics/ })

    expect(await within(record).findByText('Lucía Ortega')).toBeTruthy()
    expect(screen.getByText('No se ha podido cargar la lista de empresas.')).toBeTruthy()
  })
})
