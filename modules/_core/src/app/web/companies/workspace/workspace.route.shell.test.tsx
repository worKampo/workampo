// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
// jsdom keeps a __Host- cookie only on an https page; on http it drops it without a word.
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { initI18n } from '../../_shared/i18n/i18n'
import { problem, renderApp } from '../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../_shared/testing/_shared/warm-app'
import { coreMenu } from '../../menu'
import { companyTooltip, findCompanyName } from './workspace.route.switcher.test-support'
import {
  HOME,
  MENU_KEY,
  NORTHWIND,
  OLD_SIDEBAR_KEY,
  openAccountMenu,
  openHome,
  shellApi,
} from './workspace.route.test-support'

// The first visit downloads the lazy screen and its translations; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

describe('the company shell', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })

  // Ticket #446: the company shows alone, its role is in the tooltip, and «Inicio» is in the top row.
  it('@id:companies-92-1 shows the company alone with «name · role» in its tooltip, and «Inicio» as the current page', async () => {
    await openHome()

    const company = await findCompanyName(/Northwind Logistics/)
    expect(company.textContent).not.toContain('Propietario')
    expect((await companyTooltip(company)).textContent).toBe('Northwind Logistics · Propietario')
    const current = screen
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-current') === 'page')
    expect(current.length).toBeGreaterThan(0)
    for (const link of current) expect(link.textContent).toContain('Inicio')
  })

  it('@id:companies-446-1 the top row of the menu has «Inicio» marked, then ⓘ, and the list comes after', async () => {
    const probe = { module: 'probe', Items: () => <a href="/c/northwind/probe">Probe</a> }
    renderApp({ path: '/c/northwind', answer: shellApi(), menu: [coreMenu, probe] })
    await screen.findByText(HOME)

    const [nav] = screen.getAllByRole('navigation')
    const menu = within(nav as HTMLElement)
    const home = menu.getByRole('link', { name: 'Inicio' })
    const about = menu.getByRole('button', { name: 'Sobre worKampo' })
    const after = (a: Node, b: Node) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)

    expect(home.getAttribute('aria-current')).toBe('page')
    expect(after(home, about)).toBe(true)
    expect(after(about, menu.getByRole('link', { name: 'Probe' }))).toBe(true)
    expect(menu.getAllByRole('link', { name: 'Inicio' })).toHaveLength(1)
  })

  // The section shows with Estructura in it, a page every role can open. The empty section (example 446-2) is
  // checked in company-section.test.tsx.
  it('the «Empresa» section shows, with «Estructura» as the page every role can open', async () => {
    await openHome()

    const section = await screen.findByRole('button', { name: 'Empresa' })
    await userEvent.click(section)
    const list = document.getElementById(section.getAttribute('aria-controls') ?? '')

    expect(within(list as HTMLElement).getByRole('link', { name: 'Estructura' })).toBeTruthy()
  })

  // ADR-0097: the app mounts each module's menu section; the shell writes no entry of its own.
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
    for (const text of [
      /notificaciones/i,
      /página pública/i,
      /configuración/i,
      /ayuda/i,
      /mi cuenta/i,
    ])
      expect(screen.queryAllByText(text)).toHaveLength(0)
    expect(screen.queryAllByText(/\bplan\b|prueba/i)).toHaveLength(0)
    // Nor as an icon alone, which only has a name.
    for (const role of ['button', 'link'])
      expect(screen.queryAllByRole(role, { name: /notificaciones/i })).toHaveLength(0)
  })

  it('@id:companies-92-3 «Tu dirección» shows the app address only', async () => {
    await openHome()

    expect(screen.getByRole('heading', { name: 'Tu dirección' })).toBeTruthy()
    expect(screen.getByText('App')).toBeTruthy()
    expect(screen.getByText(`${window.location.host}/c/northwind`)).toBeTruthy()
    const main = screen.getByRole('main').textContent ?? ''
    expect(main.split(window.location.host)).toHaveLength(2)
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

  it('@id:companies-92-7 the menu starts pinned, and releasing it is kept for the next visit under the key of the company and the person', async () => {
    await openHome()

    await userEvent.click(screen.getByRole('button', { name: 'Soltar menú lateral' }))
    await userEvent.unhover(screen.getByRole('complementary'))
    expect(await screen.findByRole('button', { name: 'Desplegar menú lateral' })).toBeTruthy()
    expect(JSON.parse(localStorage.getItem(MENU_KEY) ?? 'null')).toMatchObject({ collapsed: true })
    expect(localStorage.getItem(OLD_SIDEBAR_KEY)).toBeNull()
    cleanup()
    await openHome()

    expect(screen.getByRole('button', { name: 'Desplegar menú lateral' })).toBeTruthy()
  })

  it('a browser that refuses storage still shows and releases the menu', async () => {
    const refuse = () => {
      throw new DOMException('denied', 'SecurityError')
    }
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse)
    await openHome()

    await userEvent.click(screen.getByRole('button', { name: 'Soltar menú lateral' }))
    await userEvent.unhover(screen.getByRole('complementary'))

    expect(await screen.findByRole('button', { name: 'Desplegar menú lateral' })).toBeTruthy()
  })

  it('@id:companies-196-1 the released menu offers «Fijar menú lateral» on hover, and pinning it is kept', async () => {
    await openHome()
    await userEvent.click(screen.getByRole('button', { name: 'Soltar menú lateral' }))

    await userEvent.hover(screen.getByRole('complementary'))
    await userEvent.click(await screen.findByRole('button', { name: 'Fijar menú lateral' }))

    expect(await screen.findByRole('button', { name: 'Soltar menú lateral' })).toBeTruthy()
    expect(JSON.parse(localStorage.getItem(MENU_KEY) ?? 'null')).toMatchObject({ collapsed: false })
  })

  it("what the menu remembers is Ana's in Northwind: another person in the same browser gets a pinned menu", async () => {
    localStorage.setItem(MENU_KEY, JSON.stringify({ collapsed: true, open: {} }))

    await openHome(shellApi({ id: 'u2' }))

    expect(screen.getByRole('button', { name: 'Soltar menú lateral' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Desplegar menú lateral' })).toBeNull()
  })

  it('the menu opens already released for the person who released it, with no pinned menu in between', async () => {
    localStorage.setItem(MENU_KEY, JSON.stringify({ collapsed: true, open: {} }))

    await openHome()

    expect(screen.getByRole('button', { name: 'Desplegar menú lateral' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Soltar menú lateral' })).toBeNull()
  })

  for (const saved of [
    '{',
    'null',
    '{"collapsed":"yes","open":{"company":"yes"},"evil":"<img src=x onerror=alert(1)>"}',
  ])
    it(`a saved value of ${saved} is ignored and the menu is pinned`, async () => {
      localStorage.setItem(MENU_KEY, saved)

      await openHome()

      expect(screen.getByRole('button', { name: 'Soltar menú lateral' })).toBeTruthy()
      expect(document.querySelector('img')).toBeNull()
    })

  it('signing out leaves no key of the menu in the browser, and nothing else of the browser is touched', async () => {
    localStorage.setItem(MENU_KEY, JSON.stringify({ collapsed: true, open: {} }))
    localStorage.setItem('workampo:menu:app:sol-bakery:u1', '{"collapsed":true}')
    localStorage.setItem(OLD_SIDEBAR_KEY, 'rail')
    localStorage.setItem('workampo:other', 'kept')
    const { router } = await openHome()

    const { menu } = await openAccountMenu(/Ana/)
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Cerrar sesión' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(Object.keys(localStorage).filter((key) => key.startsWith('workampo:'))).toEqual([
      'workampo:other',
    ])
  })

  it('a sign-out that fails keeps what the menu remembers', async () => {
    localStorage.setItem(MENU_KEY, JSON.stringify({ collapsed: true, open: {} }))
    await openHome(shellApi({ signOut: () => new Response('down', { status: 503 }) }))

    const { menu } = await openAccountMenu(/Ana/)
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Cerrar sesión' }))
    await screen.findByRole('alert', { hidden: true })

    expect(localStorage.getItem(MENU_KEY)).not.toBeNull()
  })

  it('a company name with markup and right-to-left text shows as text, in the menu and in its tooltip', async () => {
    const company = '<script>alert(1)</script> شركة الشمال'
    renderApp({ path: '/c/northwind', answer: shellApi({ company }) })

    const shown = await findCompanyName(/شركة الشمال/)
    expect(shown.textContent).toContain('<script>alert(1)</script>')
    expect((await companyTooltip(shown)).textContent).toBe(`${company} · Propietario`)
    expect(
      [...document.querySelectorAll('script')].some((s) => s.textContent?.includes('alert')),
    ).toBe(false)
  })

  it('the tooltip keeps «name · role» as plain text with the name inside a bdi, so its direction never reorders the role', async () => {
    const override = String.fromCodePoint(0x202e)
    const company = `شركة ${override}الشمال`
    renderApp({ path: '/c/northwind', answer: shellApi({ company }) })

    const shown = await findCompanyName(/شركة/)
    const tooltip = await companyTooltip(shown)
    expect(tooltip.textContent).toBe(`${company} · Propietario`)
    const name = tooltip.querySelector('bdi')
    expect(name?.textContent).toBe(company)
  })

  it('a name with markup in the tooltip stays literal text inside the bdi, never elements', async () => {
    for (const company of ['Acme <strong>x</strong>', '</name><name>y', '<bdi>z</bdi>']) {
      renderApp({ path: '/c/northwind', answer: shellApi({ company }) })

      const shown = await findCompanyName(company)
      const tooltip = await companyTooltip(shown)
      expect(tooltip.textContent, company).toBe(`${company} · Propietario`)
      expect(tooltip.querySelector('strong'), company).toBeNull()
      expect(tooltip.querySelector('bdi')?.textContent, company).toBe(company)
      cleanup()
    }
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
    renderApp({ path: '/c/northwind/reports', answer: shellApi() })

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
    expect(screen.getByRole('link', { name: 'Ir al inicio' }).getAttribute('href')).toBe('/home')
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
