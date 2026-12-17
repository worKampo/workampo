import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../i18n/i18n'
import { CompanyRecent } from './company-recent'
import type { CompanyEntry, CompanyRole } from './company-section'

// Ticket #448. No page of «Empresa» exists yet, so the entries are the test's own: the keys are real texts of the
// `companies` namespace, only to tell the pages apart («Empresa», «Principal», «Cerrar menú»).
const ICON = <svg aria-hidden="true" />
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
    icon: ICON,
    canOpen: (role) => role !== 'viewer',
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

function Probe({ role, scope }: { role: CompanyRole; scope: string }) {
  return (
    <>
      <CompanyRecent slug="northwind" role={role} scope={scope} entries={ENTRIES} />
      <output aria-label="Aquí" />
    </>
  )
}

// The app's tree in small: Inicio, three pages and a record inside Equipo.
function start({
  role = 'owner' as CompanyRole,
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

const recent = () => screen.queryByRole('region', { name: 'Recientes' })
const names = () =>
  within(recent() as HTMLElement)
    .getAllByRole('link')
    .map((link) => link.textContent)

describe('«Recientes» of the company shell', () => {
  it('@id:companies-448-1 shows the pages opened last, the latest first, and opens one with a click', async () => {
    const { router, go } = start()
    await screen.findByLabelText('Aquí')
    await go('/c/northwind/structure')
    await go('/c/northwind/team')
    await go('/c/northwind')

    await waitFor(() => expect(names()).toEqual(['Principal', 'Empresa']))
    await userEvent.click(within(recent() as HTMLElement).getByRole('link', { name: 'Empresa' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/c/northwind/structure'))
  })

  it('@id:companies-448-1 the row is a real link to the page', async () => {
    const { go } = start()
    await screen.findByLabelText('Aquí')
    await go('/c/northwind/structure')
    await go('/c/northwind')

    await waitFor(() =>
      expect(
        within(recent() as HTMLElement)
          .getByRole('link', { name: 'Empresa' })
          .getAttribute('href'),
      ).toBe('/c/northwind/structure'),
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

  it('uses the name for «Recientes» when the menu needs its section, and the page icon else the section one', async () => {
    const { go } = start()
    await screen.findByLabelText('Aquí')
    await go('/c/northwind/settings')
    await go('/c/northwind/team')
    await go('/c/northwind')

    await waitFor(() => expect(names()).toEqual(['Principal', 'Menú']))
    const links = within(recent() as HTMLElement).getAllByRole('link')
    expect(links[0]?.querySelector('svg')?.getAttribute('viewBox')).toBeNull()
    expect(links[1]?.querySelector('svg')?.getAttribute('viewBox')).toBe('0 0 24 24')
  })

  it('a record opened inside a page counts as that page', async () => {
    const { go } = start()
    await screen.findByLabelText('Aquí')
    await go('/c/northwind/team/42')
    await go('/c/northwind')

    await waitFor(() => expect(names()).toEqual(['Principal']))
    expect(
      within(recent() as HTMLElement)
        .getByRole('link')
        .getAttribute('href'),
    ).toBe('/c/northwind/team')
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
