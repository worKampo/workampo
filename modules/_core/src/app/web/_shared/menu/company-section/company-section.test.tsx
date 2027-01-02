import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../i18n/i18n'
import { type CompanyEntry, CompanySection, type CompanyViewer } from './company-section'

// Ticket #446. Estructura is open to every role, so the case of a section with
// no page the person can open takes the test's own entries: none that this role can open.
const CLOSED: CompanyEntry[] = [
  { key: 'team', label: 'shell.main_nav', to: '/c/$slug/team', canOpen: () => false },
  {
    key: 'roles',
    label: 'shell.close_nav',
    to: '/c/$slug/roles',
    canOpen: ({ role }) => role === 'owner',
  },
]

beforeAll(async () => {
  await initI18n(['es-ES'])
})

afterEach(cleanup)

// Whoever administers the whole company sees its people.
const viewerOf = (role: CompanyViewer['role']): CompanyViewer => ({
  role,
  seesPeople: role === 'owner' || role === 'admin',
})

async function show(entries: CompanyEntry[] | undefined, viewer: CompanyViewer) {
  const root = createRootRoute({
    component: () => (
      <CompanySection
        slug="northwind"
        viewer={viewer}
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
    await show(CLOSED, viewerOf('viewer'))

    expect(screen.queryByRole('button', { name: 'Empresa' })).toBeNull()
    expect(screen.queryByText('Empresa')).toBeNull()
  })

  it('is drawn once the role can open a page of it', async () => {
    await show(CLOSED, viewerOf('owner'))

    expect(await screen.findByRole('button', { name: 'Empresa' })).toBeTruthy()
  })

  // Ticket #462: the history is of whoever administers the whole company.
  it.each(['owner', 'admin'] as const)(
    'shows «Historial» to the %s of the whole company',
    async (role) => {
      await show(undefined, viewerOf(role))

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
    await show(undefined, viewerOf(role))

    expect(await screen.findByRole('link', { name: 'Estructura' })).toBeTruthy()
    expect(screen.queryByText('Historial')).toBeNull()
  })

  // Ticket #410.
  it('@id:companies-830-4 @id:companies-410-2 the owner has the pages in the order of the first steps', async () => {
    await show(undefined, viewerOf('owner'))

    await screen.findByRole('link', { name: 'Equipo' })
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Configuración',
      'Estructura',
      'Equipo',
      'Historial',
      'Roles',
    ])
  })

  it('@id:companies-410-2 whoever only administers a site has «Equipo»', async () => {
    await show(undefined, { role: null, seesPeople: true })

    expect((await screen.findByRole('link', { name: 'Equipo' })).getAttribute('href')).toBe(
      '/c/northwind/team',
    )
  })

  it('leaves Ctrl and a click to the browser, which opens another tab', async () => {
    await show(undefined, viewerOf('owner'))
    const link = await screen.findByRole('link', { name: 'Estructura' })

    const click = createEvent.click(link, { ctrlKey: true })
    fireEvent(link, click)

    expect(click.defaultPrevented).toBe(false)
  })

  // Ticket #408.
  it.each(['member', 'viewer', null] as const)(
    '@id:companies-408-2 «Roles» is for everyone (role %s)',
    async (role) => {
      await show(undefined, viewerOf(role))

      expect((await screen.findByRole('link', { name: 'Roles' })).getAttribute('href')).toBe(
        '/c/northwind/roles',
      )
    },
  )

  it.each(['member', 'viewer', null] as const)(
    '@id:companies-410-2 whoever sees nobody has no «Equipo» (role %s)',
    async (role) => {
      await show(undefined, viewerOf(role))

      expect(await screen.findByRole('link', { name: 'Estructura' })).toBeTruthy()
      expect(screen.queryByText('Equipo')).toBeNull()
    },
  )

  it('@id:companies-446-3 the pages follow the approved order, whatever the order they come in', async () => {
    const at = (key: string, label: CompanyEntry['label']): CompanyEntry => ({
      key,
      label,
      to: '/c/$slug/structure',
      canOpen: () => true,
    })
    await show(
      [
        at('public-page', 'shell.home'),
        at('roles', 'shell.pages.roles'),
        at('billing', 'shell.close_nav'),
        at('history', 'shell.pages.history'),
        at('team', 'shell.pages.team'),
        at('structure', 'shell.pages.structure'),
        at('settings', 'shell.pages.settings'),
      ],
      viewerOf('owner'),
    )

    await screen.findByRole('link', { name: 'Estructura' })
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Configuración',
      'Estructura',
      'Equipo',
      'Historial',
      'Cerrar menú',
      'Roles',
      'Inicio',
    ])
  })
})
