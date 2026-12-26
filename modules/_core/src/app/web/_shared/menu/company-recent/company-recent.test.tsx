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
import type { CompanyEntry, CompanyViewer } from '../company-section/company-section'
import { CompanyRecent } from './company-recent'

// Ticket #448. No page of «Empresa» exists yet, so the entries are the test's own: the keys are real texts of the
// `companies` namespace, only to tell the pages apart («Empresa», «Principal», «Cerrar menú»).
const ENTRIES: CompanyEntry[] = [
  {
    key: 'structure',
    label: 'shell.sections.company',
    to: '/c/$slug/structure',
    canOpen: () => true,
  },
  {
    key: 'team',
    label: 'shell.main_nav',
    to: '/c/$slug/team',
    canOpen: ({ role }) => role !== 'viewer',
  },
  {
    key: 'settings',
    label: 'shell.close_nav',
    recentLabel: 'shell.nav_dialog',
    to: '/c/$slug/settings',
    canOpen: () => true,
  },
]

beforeAll(async () => {
  await initI18n(['es-ES'])
})

afterEach(() => {
  cleanup()
  localStorage.clear()
})

function Probe({ role, scope }: { role: CompanyViewer['role']; scope: string }) {
  const memory = useShellMemory(scope)
  return (
    <>
      <CompanyRecent
        slug="northwind"
        viewer={{ role, seesPeople: true }}
        scope={scope}
        entries={ENTRIES}
        open={memory.open.recent}
        onOpenChange={(open) => memory.setOpen('recent', open)}
      />
      <output aria-label="Aquí" />
    </>
  )
}

// The app's tree in small: Inicio, three pages and a record inside Equipo.
function start({
  role = 'owner' as CompanyViewer['role'],
  scope = 'app:northwind:u1',
  path = '/c/northwind',
} = {}) {
  const root = createRootRoute({ component: () => <Outlet /> })
  const company = createRoute({
    getParentRoute: () => root,
    path: '/c/$slug',
    component: () => (
      <>
        <Probe role={role} scope={scope} />
        <Outlet />
      </>
    ),
  })
  const page = (name: string) => createRoute({ getParentRoute: () => company, path: name })
  const record = createRoute({ getParentRoute: () => company, path: 'team/$id' })
  const router = createRouter({
    routeTree: root.addChildren([
      company.addChildren([
        createRoute({ getParentRoute: () => company, path: '/' }),
        page('structure'),
        page('team'),
        page('settings'),
        record,
      ]),
    ]),
    history: createMemoryHistory({ initialEntries: [path] }),
  })
  render(<RouterProvider router={router} />)
  const go = (to: string) => act(() => router.navigate({ to }))
  return { router, go }
}

const recent = () => screen.queryByRole('button', { name: 'Recientes' })
const names = () => screen.getAllByRole('link').map((link) => link.textContent)

describe('«Recientes» of the company shell', () => {
  it('@id:companies-448-1 shows the pages opened last, the latest first, and opens one with a click', async () => {
    const { router, go } = start()
    await screen.findByLabelText('Aquí')
    await go('/c/northwind/structure')
    await go('/c/northwind/team')
    await go('/c/northwind')

    await waitFor(() => expect(names()).toEqual(['Principal', 'Empresa']))
    await userEvent.click(screen.getByRole('link', { name: 'Empresa' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/c/northwind/structure'))
  })

  it('@id:companies-448-1 the row is a real link to the page', async () => {
    const { go } = start()
    await screen.findByLabelText('Aquí')
    await go('/c/northwind/structure')
    await go('/c/northwind')

    await waitFor(() =>
      expect(screen.getByRole('link', { name: 'Empresa' }).getAttribute('href')).toBe(
        '/c/northwind/structure',
      ),
    )
  })

  it('leaves out the page you are on, and Inicio', async () => {
    const { go } = start()
    await screen.findByLabelText('Aquí')
    await go('/c/northwind/structure')
    await go('/c/northwind')
    await go('/c/northwind/team')

    await waitFor(() => expect(names()).toEqual(['Empresa']))
  })

  it('shows no block until a page was opened, and none on Inicio alone', async () => {
    start()
    await screen.findByLabelText('Aquí')

    expect(recent()).toBeNull()
  })

  it('shows the last three only', async () => {
    const { go } = start()
    await screen.findByLabelText('Aquí')
    await go('/c/northwind/structure')
    await go('/c/northwind/team')
    await go('/c/northwind/settings')
    await go('/c/northwind')
    await go('/c/northwind/structure')

    await waitFor(() => expect(names()).toEqual(['Menú', 'Principal']))
  })

  it('uses the name for «Recientes» when the menu needs its section to tell the page apart', async () => {
    const { go } = start()
    await screen.findByLabelText('Aquí')
    await go('/c/northwind/settings')
    await go('/c/northwind/team')
    await go('/c/northwind')

    await waitFor(() => expect(names()).toEqual(['Principal', 'Menú']))
  })

  it('@id:companies-448-1 is a section of the menu: open at first, it folds on a click and the browser remembers it', async () => {
    const { go } = start()
    await screen.findByLabelText('Aquí')
    await go('/c/northwind/structure')
    await go('/c/northwind')
    await waitFor(() => expect(names()).toEqual(['Empresa']))

    expect(recent()?.getAttribute('aria-expanded')).toBe('true')
    await userEvent.click(recent() as HTMLElement)

    expect(recent()?.getAttribute('aria-expanded')).toBe('false')
    expect(JSON.parse(localStorage.getItem('workampo:menu:app:northwind:u1') ?? '{}').open).toEqual(
      {
        recent: false,
      },
    )
  })

  it('stays closed when the browser remembers it closed', async () => {
    localStorage.setItem(
      'workampo:menu:app:northwind:u1',
      JSON.stringify({ open: { recent: false } }),
    )
    localStorage.setItem(
      'workampo:menu:recent:app:northwind:u1',
      JSON.stringify(['company.structure']),
    )
    start()
    await screen.findByLabelText('Aquí')

    await waitFor(() => expect(recent()?.getAttribute('aria-expanded')).toBe('false'))
  })

  it('a record opened inside a page counts as that page', async () => {
    const { go } = start()
    await screen.findByLabelText('Aquí')
    await go('/c/northwind/team/42')
    await go('/c/northwind')

    await waitFor(() => expect(names()).toEqual(['Principal']))
    expect(screen.getByRole('link').getAttribute('href')).toBe('/c/northwind/team')
  })

  it('@id:companies-448-2 leaves out a page the person cannot open now, and shows it again when they can', async () => {
    localStorage.setItem(
      'workampo:menu:recent:app:northwind:u1',
      JSON.stringify(['company.team', 'company.structure']),
    )
    start({ role: 'viewer' })
    await screen.findByLabelText('Aquí')

    await waitFor(() => expect(names()).toEqual(['Empresa']))
    cleanup()
    start({ role: 'owner' })
    await screen.findByLabelText('Aquí')

    await waitFor(() => expect(names()).toEqual(['Principal', 'Empresa']))
  })

  it('a page that is no longer in the menu is skipped', async () => {
    localStorage.setItem(
      'workampo:menu:recent:app:northwind:u1',
      JSON.stringify(['company.gone', 'company.structure']),
    )
    start()
    await screen.findByLabelText('Aquí')

    await waitFor(() => expect(names()).toEqual(['Empresa']))
  })

  it('keeps each person and company their own list in the same browser', async () => {
    const { go } = start({ scope: 'app:northwind:u1' })
    await screen.findByLabelText('Aquí')
    await go('/c/northwind/structure')
    await go('/c/northwind')
    await waitFor(() => expect(names()).toEqual(['Empresa']))
    cleanup()

    start({ scope: 'app:northwind:u2' })
    await screen.findByLabelText('Aquí')
    expect(recent()).toBeNull()
  })
})
