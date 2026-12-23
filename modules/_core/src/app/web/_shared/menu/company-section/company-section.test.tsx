import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../i18n/i18n'
import { type CompanyEntry, CompanySection } from './company-section'

// Ticket #446. Estructura is open to every role, so the case of a section with
// no page the person can open takes the test's own entries: none that this role can open.
const CLOSED: CompanyEntry[] = [
  { key: 'team', label: 'shell.main_nav', to: '/c/$slug/team', canOpen: () => false },
  {
    key: 'roles',
    label: 'shell.close_nav',
    to: '/c/$slug/roles',
    canOpen: (role) => role === 'owner',
  },
]

beforeAll(async () => {
  await initI18n(['es-ES'])
})

afterEach(cleanup)

type Role = Parameters<typeof CompanySection>[0]['role']

async function show(entries: CompanyEntry[] | undefined, role: Role) {
  const root = createRootRoute({
    component: () => (
      <CompanySection
        slug="northwind"
        role={role}
        open={true}
        onOpenChange={() => {}}
        {...(entries && { entries })}
      />
    ),
  })
  const router = createRouter({
    routeTree: root.addChildren([createRoute({ getParentRoute: () => root, path: '/' })]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  render(<RouterProvider router={router} />)
  await router.load()
}

describe('the «Empresa» section of the menu', () => {
  it('@id:companies-446-2 is not drawn when no page of it can be opened by the role', async () => {
    await show(CLOSED, 'viewer')

    expect(screen.queryByRole('button', { name: 'Empresa' })).toBeNull()
    expect(screen.queryByText('Empresa')).toBeNull()
  })

  it('is drawn once the role can open a page of it', async () => {
    await show(CLOSED, 'owner')

    expect(await screen.findByRole('button', { name: 'Empresa' })).toBeTruthy()
  })

  // Ticket #462: the history is of whoever administers the whole company.
  it.each(['owner', 'admin'] as const)(
    'shows «Historial» to the %s of the whole company',
    async (role) => {
      await show(undefined, role)

      expect((await screen.findByRole('link', { name: 'Historial' })).getAttribute('href')).toBe(
        '/c/northwind/history',
      )
    },
  )

  it.each([
    { id: '@id:companies-462-2', who: 'whoever only administers a site', role: null },
    { id: '@id:companies-462-3', who: 'a member', role: 'member' },
    { id: '@id:companies-462-3', who: 'a viewer', role: 'viewer' },
  ] as const)('$id has no «Historial» for $who', async ({ role }) => {
    await show(undefined, role)

    expect(await screen.findByRole('link', { name: 'Estructura' })).toBeTruthy()
    expect(screen.queryByText('Historial')).toBeNull()
  })
})
