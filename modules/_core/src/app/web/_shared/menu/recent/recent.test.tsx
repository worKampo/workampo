import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useShellMemory } from '@workampo/ui/layout'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../i18n/i18n'
import type { MenuPage } from '../_shared/menu-pages'
import { Recent } from './recent'

// Ticket #843: outside a company, as the backoffice has it. It has no page to remember yet, so these are the test's
// own. What a company adds is in company-recent.test.tsx.
const PAGES: MenuPage[] = [
  { id: 'clients.companies', to: '/companies', label: 'Empresas' },
  { id: 'clients.users', to: '/users', label: 'Usuarios' },
]
const SCOPE = 'bo:u1'

beforeAll(async () => {
  await initI18n(['es-ES'])
})

afterEach(() => {
  cleanup()
  localStorage.clear()
})

function Probe() {
  const memory = useShellMemory(SCOPE)

  return (
    <>
      <Recent
        pages={PAGES}
        scope={SCOPE}
        open={memory.open.recent}
        onOpenChange={(open) => memory.setOpen('recent', open)}
      />
      <output aria-label="Aquí" />
      <Outlet />
    </>
  )
}

async function start() {
  const root = createRootRoute({ component: Probe })
  const page = (path: string) => createRoute({ getParentRoute: () => root, path })
  const router = createRouter({
    routeTree: root.addChildren(['/home', '/account', '/companies', '/users'].map(page)),
    history: createMemoryHistory({ initialEntries: ['/home'] }),
  })
  render(<RouterProvider router={router} />)
  await screen.findByLabelText('Aquí')

  return { router, go: (to: string) => act(() => router.navigate({ to })) }
}

const recent = () => screen.queryByRole('button', { name: 'Recientes' })
const names = () => screen.queryAllByRole('link').map((link) => link.textContent)

describe('«Recientes» outside a company', () => {
  it('is not there with only Inicio and Mi cuenta opened', async () => {
    const { go } = await start()

    await go('/account')
    await go('/home')

    expect(recent()).toBeNull()
  })

  it('shows the pages opened last, the latest first, and opens one', async () => {
    const { router, go } = await start()

    await go('/companies')
    await go('/users')
    await go('/home')

    await waitFor(() => expect(names()).toEqual(['Usuarios', 'Empresas']))
    await userEvent.click(screen.getByRole('link', { name: 'Empresas' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/companies'))
  })

  it('folds on a click, and the browser remembers it in the next visit', async () => {
    const { go } = await start()
    await go('/companies')
    await go('/home')
    await waitFor(() => expect(recent()?.getAttribute('aria-expanded')).toBe('true'))

    await userEvent.click(screen.getByRole('button', { name: 'Recientes' }))
    cleanup()
    await start()

    expect(recent()?.getAttribute('aria-expanded')).toBe('false')
  })
})
