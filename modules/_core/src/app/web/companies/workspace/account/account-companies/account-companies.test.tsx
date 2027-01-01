// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}

import { cleanup, configure, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../../_shared/i18n/i18n'
import { homeOf } from '../../../../_shared/testing/_shared/home-of'
import { problem, renderApp } from '../../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../../_shared/testing/_shared/warm-app'
import { companiesAnswer, languageApi } from '../../workspace.route.test-support'

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

const INSIDE = '/c/northwind/account'

type Mine = Parameters<typeof companiesAnswer>[0]

const company = (name: string, role: string | null = 'member') => ({
  name,
  slug: name.toLowerCase().replaceAll(' ', '-'),
  role,
})

// Ana, with `list` as the answer of her companies.
function accountApi(list: () => Response) {
  const api = languageApi()

  return (request: Request) =>
    new URL(request.url).pathname === '/api/companies' && request.method === 'GET'
      ? list()
      : api(request)
}

function openAccount({ mine, path = INSIDE }: { mine: Mine; path?: string }) {
  return renderApp({ path, answer: accountApi(() => companiesAnswer(mine)) })
}

const section = async () => within(await screen.findByRole('region', { name: 'Empresas' }))
const names = (list: Awaited<ReturnType<typeof section>>) =>
  list
    .getAllByRole('listitem')
    .map((item) => within(item).getByRole('link').getAttribute('href')?.replace('/c/', ''))

describe('Mi cuenta: my companies', () => {
  it('@id:access-769-1 lists them with my role in each, and one opens on a click', async () => {
    const { router } = openAccount({
      mine: [company('Northwind', 'owner'), company('Acme', 'member')],
    })
    const companies = await section()

    const [acme, northwind] = companies.getAllByRole('listitem')

    expect(within(acme as HTMLElement).getByText('Miembro')).toBeTruthy()
    expect(within(northwind as HTMLElement).getByText('Propietario')).toBeTruthy()
    await userEvent.click(companies.getByRole('link', { name: 'Northwind' }))
    expect(await homeOf('Northwind Logistics')).toBeTruthy()
    expect(router.state.location.pathname).toBe('/c/northwind')
  })

  it('@id:access-769-2 of seven it shows five, and «Ver 2 más» the rest in the same list', async () => {
    openAccount({ mine: ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((name) => company(name)) })
    const companies = await section()
    expect(names(companies)).toEqual(['a', 'b', 'c', 'd', 'e'])

    await userEvent.click(companies.getByRole('button', { name: 'Ver 2 más' }))

    expect(companies.getAllByRole('list')).toHaveLength(1)
    expect(names(companies)).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g'])
    expect(companies.queryByRole('button', { name: /^Ver/ })).toBeNull()
    // The button is gone: reading goes on from the first one that appears.
    expect(document.activeElement).toBe(companies.getAllByRole('listitem')[5])
  })

  it('@id:access-769-2 five are shown whole, with no «Ver más»', async () => {
    openAccount({ mine: ['A', 'B', 'C', 'D', 'E'].map((name) => company(name)) })
    const companies = await section()

    expect(companies.getAllByRole('listitem')).toHaveLength(5)
    expect(companies.queryByRole('button', { name: /^Ver/ })).toBeNull()
  })

  it.each([INSIDE, '/account'])(
    '@id:access-769-3 the «+» of %s leads to creating a company, and back without creating it',
    async (path) => {
      const { router } = openAccount({ mine: [company('Northwind')], path })
      const companies = await section()

      await userEvent.click(companies.getByRole('link', { name: 'Crear otra empresa' }))

      const back = await screen.findByRole('link', { name: 'Volver a Mi cuenta' })
      expect(router.state.location.pathname).toBe('/companies/new')
      expect(screen.queryByRole('link', { name: 'Volver a mis empresas' })).toBeNull()
      await userEvent.click(back)
      expect(await screen.findByRole('heading', { level: 1, name: 'Mi cuenta' })).toBeTruthy()
      expect(router.state.location.pathname).toBe(path)
    },
  )

  it('@id:access-769-3 the way back is still there when creating a company is reloaded', async () => {
    renderApp({
      path: '/companies/new',
      state: { fromAccount: { slug: 'northwind' } },
      answer: accountApi(() => companiesAnswer([company('Northwind')])),
    })

    const back = await screen.findByRole('link', { name: 'Volver a Mi cuenta' })

    expect(back.getAttribute('href')).toBe(INSIDE)
  })

  it('@id:access-769-5 a company where I only have access to a part says its address, not a role', async () => {
    openAccount({ mine: [company('Acme', null)] })
    const companies = await section()

    expect(companies.getByText('/c/acme')).toBeTruthy()
    expect(companies.queryByText(/Propietario|Administrador|Miembro|Lector/)).toBeNull()
  })

  it('a company at another address opens there, and so does its Configuración', async () => {
    const url = 'https://acme.app.test/'
    const items = [{ ...company('Acme', 'owner'), url }]
    renderApp({ path: INSIDE, answer: accountApi(() => Response.json({ items, total: 1 })) })
    const companies = await section()

    expect(companies.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
      '/companies/new',
      'https://acme.app.test',
      'https://acme.app.test/settings?transfer=1',
    ])
  })

  it('@id:access-769-6 in no company, outside any: my email, my language, that I am in none and the «+»', async () => {
    openAccount({ mine: [], path: '/account' })
    const companies = await section()

    expect(companies.getByText('No estás en ninguna empresa')).toBeTruthy()
    expect(companies.queryByRole('list')).toBeNull()
    expect(companies.getByRole('link', { name: 'Crear otra empresa' }).getAttribute('href')).toBe(
      '/companies/new',
    )
    const profile = within(screen.getByRole('region', { name: 'Perfil' }))
    expect(profile.getByText('ana@example.com')).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Español' }).getAttribute('aria-checked')).toBe('true')
    expect(document.title).toBe('Mi cuenta · worKampo')
  })

  it('@id:access-769-6 without a session /account leads to /login and back to it', async () => {
    const { router } = renderApp({
      path: '/account',
      answer: () => problem({ status: 401, code: 'access.unauthenticated' }),
    })

    expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/login')
    expect(router.state.location.search).toEqual({ returnTo: '/account' })
  })

  it('a list that fails leaves the email and the language, and is asked for again', async () => {
    let fails = true
    renderApp({
      path: INSIDE,
      answer: accountApi(() =>
        fails ? new Response('down', { status: 400 }) : companiesAnswer([company('Acme')]),
      ),
    })
    const companies = await section()

    expect(await companies.findByText('No se han podido cargar tus empresas.')).toBeTruthy()
    const profile = within(screen.getByRole('region', { name: 'Perfil' }))
    expect(profile.getByText('ana@example.com')).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Español' })).toBeTruthy()
    fails = false
    await userEvent.click(companies.getByRole('button', { name: 'Reintentar' }))

    expect(await companies.findByRole('link', { name: 'Acme' })).toBeTruthy()
    expect(companies.queryByRole('button', { name: 'Reintentar' })).toBeNull()
  })
})
