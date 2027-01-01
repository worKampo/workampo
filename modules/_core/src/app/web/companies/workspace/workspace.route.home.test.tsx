// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
// jsdom keeps a __Host- cookie only on an https page; on http it drops it without a word.

import { cleanup, configure, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../_shared/i18n/i18n'
import { homeOf } from '../../_shared/testing/_shared/home-of'
import {
  problem,
  renderApp,
  sessionEndsAfterFirstMe,
} from '../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../_shared/testing/_shared/warm-app'
import { findCompanyName } from './workspace.route.switcher.test-support'
import { workspaceApi } from './workspace.route.test-support'

// The first visit downloads the lazy screen and its translations; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

describe('the company home', () => {
  it('@id:companies-90-1 welcomes me with the company name', async () => {
    renderApp({ path: '/c/northwind', answer: workspaceApi({ northwind: 'Northwind Logistics' }) })

    expect(await homeOf('Northwind Logistics')).toBeTruthy()
  })

  it('@id:companies-90-1 shows a long name with unicode and markup as text', async () => {
    const name = 'Cooperativa Agrícola Ñandú <img src=x onerror=alert(1)> 日本 — Sociedad Limitada'
    renderApp({ path: '/c/northwind', answer: workspaceApi({ northwind: name }) })

    expect(await homeOf(name)).toBeTruthy()
    expect(await findCompanyName(name)).toBeTruthy()
    expect(document.querySelector('img[src="x"]')).toBeNull()
  })

  it('@id:companies-90-12 another company looks the same as one that does not exist', async () => {
    const asked: string[] = []
    const api = workspaceApi({ northwind: 'Northwind Logistics' }, asked)
    renderApp({ path: '/c/sol-bakery', answer: api })
    const foreign = await screen.findByRole('heading')
    const foreignText = document.body.textContent?.replaceAll('sol-bakery', '<slug>')
    cleanup()

    renderApp({ path: '/c/missing-company', answer: api })
    await screen.findByRole('heading')
    const missingText = document.body.textContent?.replaceAll('missing-company', '<slug>')

    expect(foreign).toBeTruthy()
    // The not-found state is the company page's answer to the API, not a route that does not exist.
    expect(asked).toEqual(expect.arrayContaining(['/api/t/sol-bakery/', '/api/t/missing-company/']))
    expect(foreignText).not.toContain('Hola')
    expect(foreignText).toBe(missingText)
  })

  it('@id:companies-90-12 the not-found state is the system 404, which leads home', async () => {
    const { router } = renderApp({ path: '/c/sol-bakery', answer: workspaceApi({}) })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Página no encontrada' }),
    ).toBeTruthy()
    const home = screen.getByRole('link', { name: 'Ir al inicio' })
    expect(home.getAttribute('href')).toBe('/home')
    await waitFor(() => expect(document.title).toBe('Página no encontrada · worKampo'))
    await userEvent.click(home)

    await waitFor(() => expect(router.state.location.pathname).not.toMatch(/^\/c\/sol-bakery/))
  })

  it('@id:companies-90-12 A1 a foreign and a missing company render the same HTML, with no slug', async () => {
    const api = workspaceApi({ northwind: 'Northwind Logistics' })
    // React's generated ids count up across renders, `_r_1_` since 19.2; nothing else may differ.
    const html = () => document.body.innerHTML.replace(/_r_[0-9a-z]+_/g, '<id>')
    renderApp({ path: '/c/sol-bakery', answer: api })
    await screen.findByRole('heading', { level: 1, name: 'Página no encontrada' })
    const foreign = html()
    cleanup()

    renderApp({ path: '/c/missing-company', answer: api })
    await screen.findByRole('heading', { level: 1, name: 'Página no encontrada' })
    const missing = html()

    expect(foreign).not.toContain('sol-bakery')
    expect(missing).not.toContain('missing-company')
    expect(foreign).toBe(missing)
  })

  it('@id:companies-90-13 without a session a company page leads to /login', async () => {
    const { router } = renderApp({
      path: '/c/northwind',
      answer: () => problem({ status: 401, code: 'access.unauthenticated' }),
    })

    expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/login')
  })

  it('@id:companies-90-13 without a session a company page leads to /login carrying the way back', async () => {
    const { router } = renderApp({
      path: '/c/northwind',
      answer: () => problem({ status: 401, code: 'access.unauthenticated' }),
    })

    expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/login')
    expect(router.state.location.search).toEqual({ returnTo: '/c/northwind' })
  })

  it('@id:access-91-1 without a session a company subpage leads to /login carrying it, query included', async () => {
    for (const path of ['/c/northwind/settings', '/c/northwind/members?page=2']) {
      const { router } = renderApp({
        path,
        answer: () => problem({ status: 401, code: 'access.unauthenticated' }),
      })

      expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
      expect(router.state.location.pathname, path).toBe('/login')
      expect(router.state.location.search, path).toEqual({ returnTo: path })
      cleanup()
    }
  })

  it('@id:access-91-1 a company subpage that does not exist yet shows a page not-found state that leads back to the company', async () => {
    const asked: string[] = []
    const { router } = renderApp({
      path: '/c/northwind/reports',
      answer: workspaceApi({ northwind: 'Northwind Logistics' }, asked),
    })

    expect(await screen.findByRole('heading', { name: 'No encontramos esta página' })).toBeTruthy()
    expect(
      screen.getByText('La dirección puede estar mal escrita o la página se ha movido.'),
    ).toBeTruthy()
    expect(screen.queryByText('No encontramos esta empresa')).toBeNull()
    expect(router.state.location.pathname).toBe('/c/northwind/reports')
    expect(asked).toContain('/api/me')

    await userEvent.click(screen.getByRole('link', { name: 'Volver a Northwind Logistics' }))

    expect(await homeOf('Northwind Logistics')).toBeTruthy()
    expect(router.state.location.pathname).toMatch(/^\/c\/northwind\/?$/)
  })

  it('@id:companies-90-13 a session that expired while me was cached leads to /login carrying the way back', async () => {
    const companies = workspaceApi({ northwind: 'Northwind Logistics' })
    const { router } = renderApp({
      path: '/c/northwind',
      answer: sessionEndsAfterFirstMe((request) =>
        new URL(request.url).pathname === '/api/t/northwind/'
          ? problem({ status: 401, code: 'access.unauthenticated' })
          : companies(request),
      ),
    })

    expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(router.state.location.search).toEqual({ returnTo: '/c/northwind' })
  })

  it('@id:companies-90-13 a session that expired while me was cached leads to /login', async () => {
    const companies = workspaceApi({ northwind: 'Northwind Logistics' })
    const { router } = renderApp({
      path: '/c/northwind',
      answer: sessionEndsAfterFirstMe((request) =>
        new URL(request.url).pathname === '/api/t/northwind/'
          ? problem({ status: 401, code: 'access.unauthenticated' })
          : companies(request),
      ),
    })

    expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/login')
  })
})
