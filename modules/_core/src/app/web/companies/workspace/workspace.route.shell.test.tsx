// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
// jsdom keeps a __Host- cookie only on an https page; on http it drops it without a word.
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { initI18n } from '../../_shared/i18n/i18n'
import { problem, renderApp } from '../../_shared/testing/render-app'
import { coreMenu } from '../../menu'
import {
  HOME,
  NORTHWIND,
  openAccountMenu,
  openHome,
  shellApi,
} from './workspace.route.test-support'

// The first visit downloads the lazy screen and its translations; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

afterEach(cleanup)

const SIDEBAR_KEY = 'workampo:sidebar'

describe('the company shell', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('@id:companies-92-1 shows the company, my role and «Inicio» as the current page', async () => {
    await openHome()

    const companyLinks = screen.getAllByRole('link', { name: /Northwind Logistics/ })
    expect(companyLinks.some((link) => link.textContent?.includes('Propietario'))).toBe(true)
    const current = screen
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-current') === 'page')
    expect(current.length).toBeGreaterThan(0)
    for (const link of current) expect(link.textContent).toContain('Inicio')
  })

  // ADR-0079: the app mounts each module's menu section; the shell writes no entry of its own.
  it('shows the menu sections the app mounts, in order', async () => {
    const probe = { module: 'probe', Items: () => <a href="/c/northwind/probe">Probe</a> }
    renderApp({ path: '/c/northwind', answer: shellApi(), menu: [coreMenu, probe] })
    await screen.findByText(HOME)

    const [nav] = screen.getAllByRole('navigation')
    const links = within(nav as HTMLElement).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual(['Inicio', 'Probe'])
  })

  it('@id:companies-92-2 renders nothing that does not exist yet', async () => {
    await openHome()

    expect(screen.getAllByRole('navigation').length).toBeGreaterThan(0)
    expect(screen.queryByRole('searchbox')).toBeNull()
    for (const text of [/notificaciones/i, /página pública/i, /ajustes/i, /ayuda/i, /mi cuenta/i])
      expect(screen.queryAllByText(text)).toHaveLength(0)
    expect(screen.queryAllByText(/\bplan\b|prueba/i)).toHaveLength(0)
  })

  it('@id:companies-92-3 «Tus direcciones» shows the app address only', async () => {
    await openHome()

    expect(screen.getByRole('heading', { name: 'Tus direcciones' })).toBeTruthy()
    expect(screen.getByText('App')).toBeTruthy()
    expect(screen.getByText(`${window.location.host}/c/northwind`)).toBeTruthy()
    const main = screen.getByRole('main').textContent ?? ''
    expect(main.split(window.location.host)).toHaveLength(2)
  })

  it('@id:companies-92-4 the company button links to the company picker', async () => {
    await openHome()

    const companyLinks = screen.getAllByRole('link', { name: /Northwind Logistics/ })

    expect(companyLinks.some((link) => link.getAttribute('href') === '/companies')).toBe(true)
  })

  it('@id:companies-92-5 the user menu shows my name and email, not as items, and signs me out to /login', async () => {
    const asked: string[] = []
    const { router } = await openHome(shellApi({ asked }))

    const { menu } = await openAccountMenu(/Ana/)
    expect(within(menu).getByText('Ana')).toBeTruthy()
    expect(within(menu).getByText('ana@example.com')).toBeTruthy()
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Cerrar sesión' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(asked.some((call) => call.startsWith('DELETE '))).toBe(true)
  })

  it('@id:companies-92-5 while signing out the menu stays open, the item disabled and the button busy', async () => {
    await openHome(shellApi({ signOut: () => new Promise<Response>(() => {}) }))

    const { account, menu } = await openAccountMenu(/Ana/)
    const item = within(menu).getByRole('menuitem', { name: 'Cerrar sesión' })
    await userEvent.click(item)

    await waitFor(() => expect(item.getAttribute('aria-disabled')).toBe('true'))
    expect(account.getAttribute('aria-busy')).toBe('true')
    expect(screen.getByRole('menu')).toBeTruthy()
  })

  it('@id:companies-92-5 a sign-out that fails says so in the toast, not in the menu, and can be tried again', async () => {
    let calls = 0
    const { router } = await openHome(
      shellApi({
        signOut: () =>
          calls++ === 0
            ? new Response('down', { status: 503 })
            : new Response(null, { status: 204 }),
      }),
    )

    const { menu } = await openAccountMenu(/Ana/)
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Cerrar sesión' }))

    const toast = await screen.findByRole('alert', { hidden: true })
    expect(toast.textContent).toContain('Algo ha fallado. Vuelve a intentarlo.')
    expect(menu.contains(toast)).toBe(false)
    expect(within(menu).queryByRole('alert')).toBeNull()
    expect(screen.getByRole('menu')).toBeTruthy()
    const item = within(menu).getByRole('menuitem', { name: 'Cerrar sesión' })
    expect(item.getAttribute('aria-disabled')).not.toBe('true')
    await userEvent.click(item)
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
  })

  it('@id:companies-92-8 an account without a name shows its email, once, in place of the name', async () => {
    await openHome(shellApi({ name: null }))

    const { menu } = await openAccountMenu(/ana@example\.com/)

    expect(within(menu).getAllByText('ana@example.com')).toHaveLength(1)
  })

  it('@id:companies-92-7 the rail starts unfolded and is kept for the next visit', async () => {
    await openHome()

    await userEvent.click(screen.getByRole('button', { name: 'Plegar menú lateral' }))
    await userEvent.unhover(screen.getByRole('complementary'))
    expect(await screen.findByRole('button', { name: 'Desplegar menú lateral' })).toBeTruthy()
    expect(localStorage.getItem(SIDEBAR_KEY)).not.toBeNull()
    cleanup()
    await openHome()

    expect(screen.getByRole('button', { name: 'Desplegar menú lateral' })).toBeTruthy()
  })

  it('@id:companies-92-7 a browser that refuses storage still shows and folds the menu', async () => {
    const refuse = () => {
      throw new DOMException('denied', 'SecurityError')
    }
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse)
    await openHome()

    await userEvent.click(screen.getByRole('button', { name: 'Plegar menú lateral' }))
    await userEvent.unhover(screen.getByRole('complementary'))

    expect(await screen.findByRole('button', { name: 'Desplegar menú lateral' })).toBeTruthy()
  })

  it('@id:companies-196-1 the folded rail offers «Fijar menú lateral» on hover, and pinning it is kept', async () => {
    await openHome()
    await userEvent.click(screen.getByRole('button', { name: 'Plegar menú lateral' }))

    await userEvent.hover(screen.getByRole('complementary'))
    await userEvent.click(await screen.findByRole('button', { name: 'Fijar menú lateral' }))

    expect(await screen.findByRole('button', { name: 'Plegar menú lateral' })).toBeTruthy()
    expect(localStorage.getItem(SIDEBAR_KEY)).toBe('expanded')
  })

  it('@id:companies-196-2 the account button is the one in the menu, none in the topbar', async () => {
    await openHome()

    expect(await screen.findAllByRole('button', { name: /Ana/ })).toHaveLength(1)
    expect(within(screen.getByRole('banner')).queryByRole('button', { name: /Ana/ })).toBeNull()
  })

  it('@id:companies-92-10 the first focus is «Saltar al contenido», which leads to the main content', async () => {
    await openHome()

    await userEvent.tab()

    const skip = screen.getByRole('link', { name: 'Saltar al contenido' })
    expect(document.activeElement).toBe(skip)
    expect(skip.getAttribute('href')).toBe('#content')
    expect(screen.getByRole('main').id).toBe('content')
  })

  it('@id:companies-92-10 the tab is titled with the page, the company and the app', async () => {
    await openHome()

    await waitFor(() => expect(document.title).toBe('Inicio · Northwind Logistics · worKampo'))
  })

  it('@id:companies-92-10 a subpage that does not exist is inside the shell, with nothing current and its own title', async () => {
    renderApp({ path: '/c/northwind/settings', answer: shellApi() })

    expect(await screen.findByRole('heading', { name: 'No encontramos esta página' })).toBeTruthy()
    expect(screen.getAllByRole('navigation').length).toBeGreaterThan(0)
    expect(
      screen.getAllByRole('link').filter((link) => link.getAttribute('aria-current') === 'page'),
    ).toHaveLength(0)
    await waitFor(() =>
      expect(document.title).toBe('No encontramos esta página · Northwind Logistics · worKampo'),
    )
  })

  it('@id:companies-92-11 a company that takes long to load shows the app loader', async () => {
    const slow = () =>
      new Promise<Response>((resolve) => setTimeout(() => resolve(Response.json(NORTHWIND)), 1000))
    renderApp({ path: '/c/northwind', answer: shellApi({ context: slow }) })

    expect(await screen.findByRole('status', { name: 'Cargando' })).toBeTruthy()
    expect(await screen.findByText(HOME)).toBeTruthy()
  })

  it('@id:companies-92-11 the home paints no empty h1 while the company loads', async () => {
    let load = () => {}
    const held = new Promise<Response>((resolve) => {
      load = () => resolve(Response.json(NORTHWIND))
    })
    renderApp({ path: '/c/northwind', answer: shellApi({ context: () => held }) })

    await screen.findByRole('status', { name: 'Cargando' })
    const emptyHeadings = () =>
      [...document.querySelectorAll('h1')].filter((h1) => !h1.textContent?.trim())
    expect(emptyHeadings()).toEqual([])
    load()

    expect(await screen.findByText(HOME)).toBeTruthy()
    expect(emptyHeadings()).toEqual([])
  })

  // «Reintentar» reloads the page, which jsdom cannot do: the browser check in
  // e2e/system-pages.e2e.ts proves it.
  it('@id:companies-92-1 a company that cannot be loaded shows the system 500 without the shell', async () => {
    const context = () => problem({ status: 500, code: 'api.unexpected', reference: '7F3K-92QD' })
    renderApp({ path: '/c/northwind', answer: shellApi({ context }) })

    // The query retries a 500 three times (1 s, 2 s, 4 s) before the route gives up.
    const title = { level: 1, name: 'Algo ha ido mal' }
    expect(await screen.findByRole('heading', title, { timeout: 10_000 })).toBeTruthy()
    expect(screen.queryByRole('navigation')).toBeNull()
    expect(screen.getByText('7F3K-92QD').tagName).toBe('CODE')
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ir al inicio' }).getAttribute('href')).toBe('/')
    expect(document.body.textContent).not.toContain('Northwind Logistics')
  }, 15_000)

  it('@id:companies-90-12 a company I cannot open shows the system 404 without the shell', async () => {
    renderApp({ path: '/c/sol-bakery', answer: shellApi() })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Página no encontrada' }),
    ).toBeTruthy()
    expect(screen.queryByRole('navigation')).toBeNull()
  })
})
