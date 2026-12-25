import { createRoute, Outlet } from '@tanstack/react-router'
import { cleanup, configure, screen, within } from '@testing-library/react'
import { buttonClassName } from '@workampo/ui/actions'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { ApiError } from '#app/use-cases/_shared/api-error/api-error'
import { renderRoutes } from '../help/help.test-support'
import { initI18n } from '../i18n/i18n'
import { rootRoute } from '../router/_shared/root-route'
import { NoAccessPage } from './no-access'

// Ticket #103: the shared 403 in a place with its own layout. The backoffice does not exist yet; this one
// stands for it, with its own menu and home, and a Support person opening a section of the staff.

// The 403 page of a place without its own loads on demand; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

afterEach(cleanup)

function BackofficeForbidden() {
  return (
    <NoAccessPage
      body="Tu acceso al backoffice no incluye esta página. Si la necesitas, pídeselo a un administrador."
      home={
        <a href="/bo" className={buttonClassName({ variant: 'secondary' })}>
          Ir al inicio
        </a>
      }
    />
  )
}

function tree({ withPlace = true }: { withPlace?: boolean } = {}) {
  const layout = createRoute({
    getParentRoute: () => rootRoute,
    path: '/bo',
    staticData: withPlace ? { forbidden: BackofficeForbidden } : {},
    component: () => (
      <div>
        <nav aria-label="Menú del backoffice">Empresas · Equipo</nav>
        <main>
          <Outlet />
        </main>
      </div>
    ),
  })
  const team = createRoute({
    getParentRoute: () => layout,
    path: '/equipo',
    loader: () => {
      throw new ApiError({ code: 'unknown', status: 403 })
    },
  })

  return rootRoute.addChildren([layout.addChildren([team])])
}

describe('the 403 of a place with its own layout', () => {
  it('@id:companies-103-4 shows the same block in the content area, with the backoffice menu around', async () => {
    renderRoutes({ routeTree: tree(), path: '/bo/equipo' })

    const title = await screen.findByRole('heading', { level: 1, name: 'No tienes acceso a esto' })
    const main = screen.getByRole('main')
    expect(main.contains(title)).toBe(true)
    expect(within(main).getByText('Error 403')).toBeTruthy()
    expect(within(main).getByRole('link', { name: 'Ir al inicio' }).getAttribute('href')).toBe(
      '/bo',
    )
    expect(main.textContent).toContain('Tu acceso al backoffice no incluye esta página.')
    expect(screen.getByRole('navigation', { name: 'Menú del backoffice' })).toBeTruthy()
    expect(document.activeElement).toBe(title)
  })

  it('a place that says nothing offers the entry destination, never a path from the URL', async () => {
    renderRoutes({ routeTree: tree({ withPlace: false }), path: '/bo/equipo' })

    await screen.findByRole('heading', { level: 1, name: 'No tienes acceso a esto' })
    const main = screen.getByRole('main')
    expect(main.textContent).toContain('Tu acceso no incluye esta página.')
    expect(within(main).getByRole('link', { name: 'Ir al inicio' }).getAttribute('href')).toBe(
      '/home',
    )
    expect(main.textContent).not.toContain('equipo')
  })
})
