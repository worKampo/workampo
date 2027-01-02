// @vitest-environment-options {"jsdom":{"url":"https://bo.test/"}}

import {
  cleanup,
  configure,
  createEvent,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import type { StaffRole } from '#domain/access/staff'
import { initI18n } from '../../web/_shared/i18n/i18n'
import { renderBackoffice } from '../_shared/testing/_shared/render-backoffice'

// The first visit downloads the lazy screen and its texts; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

afterEach(() => {
  cleanup()
  // What the menu remembers open.
  localStorage.clear()
})

const problem = ({ status, code }: { status: number; code: string }) =>
  Response.json({ type: 'about:blank', status, code }, { status })

const NOBODY = { count: 0, first: null }

// The backoffice's API: only ana@example.com is of the team, and the session exists once the code is right.
function teamApi({
  role = 'admin',
  signedIn = false,
  pending = { companies: NOBODY, people: NOBODY },
}: {
  role?: StaffRole
  signedIn?: boolean
  pending?: { companies: object; people: object }
}) {
  const state = { signedIn }
  const answer = async (request: Request) => {
    const { pathname } = new URL(request.url)
    if (pathname === '/api/me')
      return state.signedIn
        ? Response.json({ id: 'u1', email: 'ana@example.com', name: 'Ana Admin', role })
        : problem({ status: 401, code: 'access.unauthenticated' })
    if (pathname === '/api/requests') return Response.json(pending)
    if (pathname === '/api/companies') return Response.json({ items: [], total: 0, counts: {} })
    if (pathname === '/api/sign-in-codes') {
      const { email } = await request.json<{ email: string }>()
      return email === 'ana@example.com'
        ? new Response(null, { status: 202 })
        : problem({ status: 403, code: 'access.not_staff' })
    }
    state.signedIn = request.method === 'POST'
    return state.signedIn
      ? Response.json({ user: { id: 'u1', email: 'ana@example.com' } }, { status: 201 })
      : new Response(null, { status: 204 })
  }

  return { answer, state }
}

async function askForCode(email: string) {
  await userEvent.type(await screen.findByRole('textbox'), email)
  await userEvent.click(screen.getByRole('button', { name: 'Continuar' }))
}

describe('the backoffice', () => {
  it('@id:access-335-1 the code of someone of the team leads to Inicio, with their name and role', async () => {
    const { router } = renderBackoffice({ path: '/', answer: teamApi({}).answer })

    await askForCode('ana@example.com')
    await screen.findByText('ana@example.com')
    await userEvent.type(await screen.findByRole('textbox'), '424242{Enter}')

    expect(await screen.findByRole('heading', { level: 1, name: /Hola, Ana/ })).toBeTruthy()
    expect(screen.getByText(/^Administrador del equipo de/)).toBeTruthy()
    expect(router.state.location.pathname).toBe('/home')
  })

  it('@id:access-335-2 an email that is not of the team is told so, and can try another', async () => {
    const { router } = renderBackoffice({ path: '/login', answer: teamApi({}).answer })

    await askForCode('eva@example.com')

    expect(await screen.findByRole('heading', { name: 'Sin acceso al backoffice' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/login')
    await userEvent.click(screen.getByRole('button', { name: 'Usar otro email' }))
    expect(await screen.findByRole('textbox')).toBeTruthy()
  })

  it('offers no Google and no password', async () => {
    renderBackoffice({ path: '/login', answer: teamApi({}).answer })

    await screen.findByRole('textbox')

    expect(screen.queryByRole('link', { name: /Google/ })).toBeNull()
    expect(document.querySelector('input[type="password"]')).toBeNull()
  })

  it('the menu has only what exists: Inicio, Clientes with Empresas, and «Mi cuenta» first in that of the person', async () => {
    renderBackoffice({ path: '/home', answer: teamApi({ signedIn: true }).answer })

    const menu = await screen.findByRole('navigation', { name: 'Principal' })
    expect(
      within(menu)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Inicio'])
    await userEvent.click(within(menu).getByRole('button', { name: 'Clientes' }))
    expect(within(menu).getByRole('link', { name: 'Empresas' }).getAttribute('href')).toBe(
      '/companies',
    )

    await userEvent.click(screen.getByRole('button', { name: /Ana Admin/ }))
    const items = await screen.findAllByRole('menuitem')
    expect(items.map((item) => item.textContent)).toEqual(['Mi cuenta', 'Cerrar sesión'])
  })

  it('@id:companies-829-1 who asks for more is in the menu and in Inicio, which lead to only those', async () => {
    const first = { name: 'Sol Bakery', key: 'core.max-places', asked: 300, had: 200 }
    const pending = { companies: { count: 1, first }, people: NOBODY }
    const { router } = renderBackoffice({
      path: '/home',
      answer: teamApi({ signedIn: true, pending }).answer,
    })

    const line = await screen.findByRole('link', { name: '1 empresa pide más' })
    expect(screen.getByText('Sol Bakery · 300 lugares en vez de 200')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Clientes, 1 pide más' }))
    expect(screen.getByRole('link', { name: 'Empresas, 1 pide más' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Usuarios' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Tienes 1 cosa para hacer' }))
    expect(document.activeElement).toBe(line)
    await userEvent.click(line)

    await waitFor(() => expect(router.state.location.pathname).toBe('/companies'))
    expect(router.state.location.search).toEqual({ view: 'asking' })
    // Left loading, the router's timer fires once jsdom is gone.
    await waitFor(() => expect(router.state.status).toBe('idle'))
  })

  it('@id:companies-829-5 several who ask: the first of them and how many more, people apart', async () => {
    const first = { name: 'Marta Gil', key: 'core.max-owned', asked: 5, had: 3 }
    const pending = { companies: NOBODY, people: { count: 3, first } }
    renderBackoffice({ path: '/home', answer: teamApi({ signedIn: true, pending }).answer })

    const line = await screen.findByRole('link', { name: '3 cuentas piden más' })

    expect(line.getAttribute('href')).toBe('/users?view=asking')
    expect(screen.getByText('Marta Gil y 2 más')).toBeTruthy()
    expect(screen.queryByRole('link', { name: /empresa/ })).toBeNull()
  })

  it('with nobody waiting Inicio says so, and the menu has no number', async () => {
    renderBackoffice({ path: '/home', answer: teamApi({ signedIn: true }).answer })

    expect(await screen.findByText('No hay nada pendiente')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Clientes' })).toBeTruthy()
  })

  it('Ctrl and a click on Empresas is left to the browser, which opens another tab', async () => {
    renderBackoffice({ path: '/home', answer: teamApi({ signedIn: true }).answer })
    await userEvent.click(await screen.findByRole('button', { name: 'Clientes' }))
    const link = screen.getByRole('link', { name: 'Empresas' })

    const click = createEvent.click(link, { ctrlKey: true })
    fireEvent(link, click)

    expect(click.defaultPrevented).toBe(false)
  })

  it('signing out goes back to the entry', async () => {
    const { router } = renderBackoffice({
      path: '/home',
      answer: teamApi({ signedIn: true }).answer,
    })

    await userEvent.click(await screen.findByRole('button', { name: /Ana Admin/ }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Cerrar sesión' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
  })

  it('@id:access-335-5 whoever leaves the team is out at the next request', async () => {
    const { answer, state } = teamApi({ signedIn: true })
    const { router, queryClient } = renderBackoffice({ path: '/home', answer })
    await screen.findByRole('heading', { level: 1, name: /Hola, Ana/ })

    state.signedIn = false
    await queryClient.refetchQueries()

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
  })
})
