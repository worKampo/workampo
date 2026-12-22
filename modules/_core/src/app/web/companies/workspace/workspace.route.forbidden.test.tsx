// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { createRoute } from '@tanstack/react-router'
import { cleanup, configure, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { ApiError } from '#app/use-cases/_shared/api-error/api-error'
import { memberApi, renderRoutes } from '../../_shared/help/help.test-support'
import { initI18n } from '../../_shared/i18n/i18n'
import { rootRoute } from '../../_shared/router/_shared/root-route'
import { renderApp } from '../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../_shared/testing/_shared/warm-app'
import { workspaceRoute } from './workspace.route'

// Ticket #103: the 403 of a page of the company, inside the shell (no module has a role-limited page yet,
// so the pages that answer 403 are these tests').

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

const HOME = 'Inicio de prueba'

// The company's pages: its home and two that fail as the API would.
function tree() {
  const home = createRoute({
    getParentRoute: () => workspaceRoute,
    path: '/',
    component: () => <h1>{HOME}</h1>,
  })
  const forbidden = createRoute({
    getParentRoute: () => workspaceRoute,
    path: '/ajustes',
    loader: () => {
      throw new ApiError({ code: 'unknown', status: 403 })
    },
  })
  const broken = createRoute({
    getParentRoute: () => workspaceRoute,
    path: '/roto',
    loader: () => {
      throw new ApiError({ code: 'unknown', status: 500, reference: '7F3K-92QD' })
    },
  })

  return rootRoute.addChildren([workspaceRoute.addChildren([home, forbidden, broken])])
}

describe('the 403 of a company page', () => {
  it('@id:companies-103-1 takes the content area, keeps the menu and puts the focus on the title', async () => {
    renderRoutes({ routeTree: tree(), path: '/c/northwind/ajustes' })

    const title = await screen.findByRole('heading', { level: 1, name: 'No tienes acceso a esto' })
    const main = screen.getByRole('main')
    expect(main.contains(title)).toBe(true)
    expect(main.textContent).toContain(
      'Tu acceso en Northwind Logistics no incluye esta página. Si la necesitas, pídeselo a un administrador.',
    )
    expect(within(main).getByText('Error 403')).toBeTruthy()
    expect(within(main).getByRole('link', { name: 'Ir al inicio' })).toBeTruthy()
    // The menu is still around the page: the side navigation and the company's name.
    expect(screen.getAllByRole('navigation').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Northwind Logistics/).length).toBeGreaterThan(1)
    expect(document.activeElement).toBe(title)
    expect(document.title).toBe('No tienes acceso a esto · Northwind Logistics · worKampo')
  })

  it('@id:companies-103-2 «Ir al inicio» goes to the company home', async () => {
    renderRoutes({ routeTree: tree(), path: '/c/northwind/ajustes' })

    const home = await screen.findByRole('link', { name: 'Ir al inicio' })
    expect(home.getAttribute('href')).toBe('/c/northwind')
    await userEvent.click(home)

    expect(await screen.findByRole('heading', { level: 1, name: HOME })).toBeTruthy()
    expect(screen.queryByText('No tienes acceso a esto')).toBeNull()
  })

  it('@id:companies-103-3 a company the person is not a member of answers the 404, not the 403', async () => {
    renderApp({
      path: '/c/contoso/ajustes',
      answer: (request) => memberApi(request),
    })

    expect(await screen.findByRole('heading', { name: 'Página no encontrada' })).toBeTruthy()
    expect(screen.queryByText('No tienes acceso a esto')).toBeNull()
    expect(screen.queryByText('Error 403')).toBeNull()
  })

  it('a failure of ours is still the root 500 page, not a 403', async () => {
    renderRoutes({ routeTree: tree(), path: '/c/northwind/roto' })

    expect(await screen.findByRole('heading', { name: 'Algo ha ido mal' })).toBeTruthy()
    expect(screen.getByText('7F3K-92QD')).toBeTruthy()
    expect(screen.queryByText('No tienes acceso a esto')).toBeNull()
  })
})
