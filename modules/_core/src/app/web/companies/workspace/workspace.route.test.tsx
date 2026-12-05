// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
// jsdom keeps a __Host- cookie only on an https page; on http it drops it without a word.
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { initI18n } from '../../_shared/i18n/i18n'
import { problem, renderApp, sessionEndsAfterFirstMe } from '../../_shared/testing/render-app'
import { coreMenu } from '../../menu'

// The first visit downloads the lazy screen and its translations; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

afterEach(cleanup)

// Texts load through the real loader, unless a test fails a language's load.
const texts = vi.hoisted(() => ({
  gate: (_language: string): Promise<void> | undefined => undefined,
}))
vi.mock('#i18n/load-namespace', async (original) => {
  const real = await original<typeof import('#i18n/load-namespace')>()
  return {
    loadNamespace: async (request: { language: string; namespace: string }) => {
      await texts.gate(request.language)
      return real.loadNamespace(request)
    },
  }
})

// Signed in as a member of `companies` only; any other slug answers like the API's identical 404.
function workspaceApi(companies: Record<string, string>, asked: string[] = []) {
  return (request: Request) => {
    const { pathname } = new URL(request.url)
    asked.push(pathname)
    if (pathname === '/api/me')
      return Response.json({ id: 'u1', email: 'ana@example.com', name: 'Ana' })
    const slug = /^\/api\/t\/([^/]+)\/$/.exec(pathname)?.[1]
    const name = slug && companies[slug]
    if (slug && name) return Response.json({ name, slug, role: 'owner' })

    return problem({ status: 404, code: 'companies.not_found' })
  }
}

describe('the company home', () => {
  it('@id:companies-90-1 welcomes me with the company name', async () => {
    renderApp({ path: '/c/northwind', answer: workspaceApi({ northwind: 'Northwind Logistics' }) })

    expect(await screen.findByText('Bienvenido a Northwind Logistics')).toBeTruthy()
  })

  it('@id:companies-90-1 shows a long name with unicode and markup as text', async () => {
    const name = 'Cooperativa Agrícola Ñandú <img src=x onerror=alert(1)> 日本 — Sociedad Limitada'
    renderApp({ path: '/c/northwind', answer: workspaceApi({ northwind: name }) })

    expect(await screen.findByText(`Bienvenido a ${name}`)).toBeTruthy()
    expect(document.querySelector('img[src="x"]')).toBeNull()
  })

  it('@id:companies-90-12 another company looks the same as one that does not exist', async () => {
    const asked: string[] = []
    const api = workspaceApi({ northwind: 'Northwind Logistics' }, asked)
    renderApp({ path: '/c/sol-bakery', answer: api })
    const foreign = await screen.findByRole('heading')
    const foreignText = document.body.textContent?.replaceAll('sol-bakery', '<slug>')
    cleanup()

    renderApp({ path: '/c/missing-company', answer: api })
    await screen.findByRole('heading')
    const missingText = document.body.textContent?.replaceAll('missing-company', '<slug>')

    expect(foreign).toBeTruthy()
    // The not-found state is the company page's answer to the API, not a route that does not exist.
    expect(asked).toEqual(expect.arrayContaining(['/api/t/sol-bakery/', '/api/t/missing-company/']))
    expect(foreignText).not.toContain('Bienvenido')
    expect(foreignText).toBe(missingText)
  })

  it('@id:companies-90-12 the not-found state is the system 404, which leads home', async () => {
    const { router } = renderApp({ path: '/c/sol-bakery', answer: workspaceApi({}) })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Página no encontrada' }),
    ).toBeTruthy()
    const home = screen.getByRole('link', { name: 'Ir al inicio' })
    expect(home.getAttribute('href')).toBe('/')
    await waitFor(() => expect(document.title).toBe('Página no encontrada · worKampo'))
    await userEvent.click(home)

    await waitFor(() => expect(router.state.location.pathname).not.toMatch(/^\/c\/sol-bakery/))
  })

  it('@id:companies-90-12 A1 a foreign and a missing company render the same HTML, with no slug', async () => {
    const api = workspaceApi({ northwind: 'Northwind Logistics' })
    // React's generated ids count up across renders; nothing else may differ.
    const html = () => document.body.innerHTML.replace(/«r[0-9a-z]+»|:r[0-9a-z]+:/g, '<id>')
    renderApp({ path: '/c/sol-bakery', answer: api })
    await screen.findByRole('heading', { level: 1, name: 'Página no encontrada' })
    const foreign = html()
    cleanup()

    renderApp({ path: '/c/missing-company', answer: api })
    await screen.findByRole('heading', { level: 1, name: 'Página no encontrada' })
    const missing = html()

    expect(foreign).not.toContain('sol-bakery')
    expect(missing).not.toContain('missing-company')
    expect(foreign).toBe(missing)
  })

  it('@id:companies-90-13 without a session a company page leads to /login', async () => {
    const { router } = renderApp({
      path: '/c/northwind',
      answer: () => problem({ status: 401, code: 'access.unauthenticated' }),
    })

    expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/login')
  })

  it('@id:companies-90-13 without a session a company page leads to /login carrying the way back', async () => {
    const { router } = renderApp({
      path: '/c/northwind',
      answer: () => problem({ status: 401, code: 'access.unauthenticated' }),
    })

    expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/login')
    expect(router.state.location.search).toEqual({ returnTo: '/c/northwind' })
  })

  it('@id:access-91-1 without a session a company subpage leads to /login carrying it, query included', async () => {
    for (const path of ['/c/northwind/settings', '/c/northwind/members?page=2']) {
      const { router } = renderApp({
        path,
        answer: () => problem({ status: 401, code: 'access.unauthenticated' }),
      })

      expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
      expect(router.state.location.pathname, path).toBe('/login')
      expect(router.state.location.search, path).toEqual({ returnTo: path })
      cleanup()
    }
  })

  it('@id:access-91-1 a company subpage that does not exist yet shows a page not-found state that leads back to the company', async () => {
    const asked: string[] = []
    const { router } = renderApp({
      path: '/c/northwind/settings',
      answer: workspaceApi({ northwind: 'Northwind Logistics' }, asked),
    })

    expect(await screen.findByRole('heading', { name: 'No encontramos esta página' })).toBeTruthy()
    expect(
      screen.getByText('La dirección puede estar mal escrita o la página se ha movido.'),
    ).toBeTruthy()
    expect(screen.queryByText('No encontramos esta empresa')).toBeNull()
    expect(router.state.location.pathname).toBe('/c/northwind/settings')
    expect(asked).toContain('/api/me')

    await userEvent.click(screen.getByRole('link', { name: 'Volver a Northwind Logistics' }))

    expect(await screen.findByText('Bienvenido a Northwind Logistics')).toBeTruthy()
    expect(router.state.location.pathname).toMatch(/^\/c\/northwind\/?$/)
  })

  it('@id:companies-90-13 a session that expired while me was cached leads to /login carrying the way back', async () => {
    const companies = workspaceApi({ northwind: 'Northwind Logistics' })
    const { router } = renderApp({
      path: '/c/northwind',
      answer: sessionEndsAfterFirstMe((request) =>
        new URL(request.url).pathname === '/api/t/northwind/'
          ? problem({ status: 401, code: 'access.unauthenticated' })
          : companies(request),
      ),
    })

    expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(router.state.location.search).toEqual({ returnTo: '/c/northwind' })
  })

  it('@id:companies-90-13 a session that expired while me was cached leads to /login', async () => {
    const companies = workspaceApi({ northwind: 'Northwind Logistics' })
    const { router } = renderApp({
      path: '/c/northwind',
      answer: sessionEndsAfterFirstMe((request) =>
        new URL(request.url).pathname === '/api/t/northwind/'
          ? problem({ status: 401, code: 'access.unauthenticated' })
          : companies(request),
      ),
    })

    expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/login')
  })
})

// The shell's API: me (with or without a name), the context of `northwind`, and a sign-out that
// answers with `signOut`. `context` overrides the context's answer.
function shellApi({
  name = 'Ana',
  signOut = () => new Response(null, { status: 204 }),
  context,
  asked = [],
}: Partial<{
  name: string | null
  signOut: () => Response | Promise<Response>
  context: () => Response | Promise<Response>
  asked: string[]
}> = {}) {
  const companies = workspaceApi({ northwind: 'Northwind Logistics' })
  return (request: Request) => {
    const { pathname } = new URL(request.url)
    asked.push(`${request.method} ${pathname}`)
    if (request.method === 'DELETE') return signOut()
    if (pathname === '/api/me')
      return Response.json({ id: 'u1', email: 'ana@example.com', ...(name ? { name } : {}) })
    if (pathname === '/api/t/northwind/' && context) return context()

    return companies(request)
  }
}

const HOME = 'Bienvenido a Northwind Logistics'
const SIDEBAR_KEY = 'workampo:sidebar'
const NORTHWIND = { name: 'Northwind Logistics', slug: 'northwind', role: 'owner' }

async function openHome(answer = shellApi()) {
  const rendered = renderApp({ path: '/c/northwind', answer })
  await screen.findByText(HOME)
  return rendered
}

// The sidebar's account button: the only one, as the side menu renders it only while open.
async function openAccountMenu(name: RegExp) {
  const [account] = await screen.findAllByRole('button', { name })
  if (!account) throw new Error(`no account button named ${name}`)
  account.focus()
  await userEvent.keyboard('{Enter}')
  return { account, menu: await screen.findByRole('menu') }
}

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

const LANGUAGE_COOKIE = '__Host-lang'

// Tests plant and clear the cookie by hand, as the login page or an old visit would have left it.
function setCookie(text: string) {
  // biome-ignore lint/suspicious/noDocumentCookie: the test writes the raw cookie on purpose.
  document.cookie = text
}

function held<T>() {
  let release: (value: T) => void = () => {}
  const promise = new Promise<T>((resolve) => {
    release = resolve
  })

  return { promise, release }
}

// Ana in Northwind Logistics, with `language` saved and the company's `defaultLanguage`; PATCH
// /api/me answers `patch`, and the bodies it gets are kept in `sent`.
function languageApi({
  language = null,
  defaultLanguage = 'es',
  patch = (body: { language: string }) => Response.json({ ...ANA, ...body }),
  sent = [],
}: Partial<{
  language: string | null
  defaultLanguage: string
  patch: (body: { language: string }) => Response | Promise<Response>
  sent: unknown[]
}> = {}) {
  return async (request: Request) => {
    const { pathname } = new URL(request.url)
    if (pathname === '/api/me' && request.method === 'PATCH') {
      const body = await request.json<{ language: string }>()
      sent.push(body)
      return patch(body)
    }
    if (pathname === '/api/me') return Response.json({ ...ANA, language })
    if (pathname === '/api/t/northwind/') return Response.json({ ...NORTHWIND, defaultLanguage })

    return problem({ status: 404, code: 'companies.not_found' })
  }
}

const ANA = { id: 'u1', email: 'ana@example.com', name: 'Ana' }

describe('the language group of the user menu', () => {
  afterEach(async () => {
    texts.gate = () => undefined
    setCookie(`${LANGUAGE_COOKIE}=; Secure; Path=/; Max-Age=0`)
    await initI18n(['es-ES'])
  })

  it('@id:access-94-3 is a line of three options named in their own language, showing their code', async () => {
    await openHome(languageApi())

    const { menu } = await openAccountMenu(/Ana/)

    const group = within(menu).getByRole('group', { name: 'Idioma' })
    expect(within(menu).getByText('Idioma')).toBeTruthy()
    const items = within(group).getAllByRole('menuitemradio')
    expect(items.map((item) => item.textContent)).toEqual(['EN', 'ES', 'CA'])
    expect(items.map((item) => item.getAttribute('aria-label'))).toEqual([
      'English',
      'Español',
      'Català',
    ])
    expect(items.map((item) => item.getAttribute('lang'))).toEqual(['en', 'es', 'ca'])
    expect(items.map((item) => item.getAttribute('aria-checked'))).toEqual([
      'false',
      'true',
      'false',
    ])
  })

  it('@id:access-94-3 choosing «English» saves it to my account and switches with the menu open on it', async () => {
    const sent: unknown[] = []
    await openHome(languageApi({ sent }))
    const { menu } = await openAccountMenu(/Ana/)

    await userEvent.click(within(menu).getByRole('menuitemradio', { name: 'English' }))

    expect(await screen.findByText('Welcome to Northwind Logistics')).toBeTruthy()
    expect(sent).toEqual([{ language: 'en' }])
    const english = within(screen.getByRole('menu')).getByRole('menuitemradio', { name: 'English' })
    expect(english.getAttribute('aria-checked')).toBe('true')
    expect(document.activeElement).toBe(english)
    expect(within(screen.getByRole('menu')).getByRole('group', { name: 'Language' })).toBeTruthy()
    expect(
      within(screen.getByRole('menu')).getByRole('menuitem', { name: 'Sign out' }),
    ).toBeTruthy()
    // With a session the choice belongs to the account only.
    expect(document.cookie).not.toContain(LANGUAGE_COOKIE)
  })

  it('@id:access-94-3 while saving, the option is busy, the menu open and the page unchanged', async () => {
    const saving = held<Response>()
    await openHome(languageApi({ patch: () => saving.promise }))
    const { menu } = await openAccountMenu(/Ana/)
    const english = within(menu).getByRole('menuitemradio', { name: 'English' })

    await userEvent.click(english)

    await waitFor(() => expect(english.getAttribute('aria-busy')).toBe('true'))
    expect(screen.getByRole('menu')).toBeTruthy()
    expect(screen.getByText(HOME)).toBeTruthy()
    saving.release(Response.json({ ...ANA, language: 'en' }))
    expect(await screen.findByText('Welcome to Northwind Logistics')).toBeTruthy()
  })

  it('@id:access-94-3 choosing the language my account already has sends nothing', async () => {
    const sent: unknown[] = []
    await openHome(languageApi({ sent, language: 'es' }))
    const { menu } = await openAccountMenu(/Ana/)

    await userEvent.click(within(menu).getByRole('menuitemradio', { name: 'Español' }))
    // A later choice that does save: had «Español» sent anything, it would be there first.
    await userEvent.click(
      within(screen.getByRole('menu')).getByRole('menuitemradio', { name: 'English' }),
    )

    expect(await screen.findByText('Welcome to Northwind Logistics')).toBeTruthy()
    expect(sent).toEqual([{ language: 'en' }])
  })

  it('@id:access-94-3 choosing the language the company shows saves it as mine', async () => {
    const sent: unknown[] = []
    await openHome(languageApi({ sent }))
    const { menu } = await openAccountMenu(/Ana/)

    await userEvent.click(within(menu).getByRole('menuitemradio', { name: 'Español' }))

    await waitFor(() => expect(sent).toEqual([{ language: 'es' }]))
    expect(screen.getByText('Bienvenido a Northwind Logistics')).toBeTruthy()
  })

  it('@id:access-94-3 signing out while the choice saves keeps the language of the page', async () => {
    const saving = held<Response>()
    const api = languageApi({ patch: () => saving.promise })
    const { router } = await openHome((request) =>
      request.method === 'DELETE' ? new Response(null, { status: 204 }) : api(request),
    )
    const { menu } = await openAccountMenu(/Ana/)

    await userEvent.click(within(menu).getByRole('menuitemradio', { name: 'English' }))
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Cerrar sesión' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    saving.release(Response.json({ ...ANA, language: 'en' }))
    // The late save has nothing to wait on that shows; give it time to settle.
    await new Promise((resolve) => setTimeout(resolve, 100))

    expect(document.documentElement.lang).toBe('es')
  })

  // Catalan, since es and en are each other's chain and already loaded.
  it('@id:access-94-3 texts that fail to load save nothing, change nothing and say so in the toast', async () => {
    texts.gate = (language) =>
      language === 'ca' ? Promise.reject(new Error('offline')) : undefined
    const sent: unknown[] = []
    await openHome(languageApi({ sent }))
    const { menu } = await openAccountMenu(/Ana/)

    await userEvent.click(within(menu).getByRole('menuitemradio', { name: 'Català' }))

    await expectLanguageToast(menu)
    expect(sent).toEqual([])
    expectSpanishUnchanged(menu)
  })

  it('@id:access-94-3 a save that fails changes nothing and says so in the toast', async () => {
    await openHome(languageApi({ patch: () => new Response('down', { status: 503 }) }))
    const { menu } = await openAccountMenu(/Ana/)

    await userEvent.click(within(menu).getByRole('menuitemradio', { name: 'English' }))

    await expectLanguageToast(menu)
    expectSpanishUnchanged(menu)
  })
})

// E2 of #279: the notice is the shared toast, outside the menu, which stays open.
async function expectLanguageToast(menu: HTMLElement) {
  const toast = await screen.findByRole('alert', { hidden: true })
  expect(toast.textContent).toContain('No se pudo cambiar el idioma')
  expect(menu.contains(toast)).toBe(false)
  expect(within(menu).queryByRole('alert')).toBeNull()
  expect(screen.getByRole('menu')).toBeTruthy()

  return toast
}

describe('the user menu of #279', () => {
  afterEach(async () => {
    texts.gate = () => undefined
    vi.unstubAllGlobals()
    document.documentElement.classList.remove('dark')
    document.documentElement.removeAttribute('data-theme')
    localStorage.clear()
    setCookie(`${LANGUAGE_COOKIE}=; Secure; Path=/; Max-Age=0`)
    await initI18n(['es-ES'])
  })

  // jsdom has no matchMedia: a system that is light, which the returned function can turn dark.
  function stubSystem() {
    const listeners = new Set<() => void>()
    const media = {
      matches: false,
      addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
    }
    vi.stubGlobal('matchMedia', () => media)

    return (dark: boolean) => {
      media.matches = dark
      for (const listener of listeners) listener()
    }
  }

  it('@id:companies-92-5 shows the header, «Mi cuenta» disabled, language, theme and «Cerrar sesión», in that order', async () => {
    stubSystem()
    await openHome(shellApi({ name: 'Ana Pérez' }))

    const { menu } = await openAccountMenu(/Ana Pérez/)

    const header = within(menu).getByText('Ana Pérez')
    expect(header.getAttribute('dir')).toBe('auto')
    expect(within(menu).getByText('ana@example.com').getAttribute('dir')).toBe('auto')
    expect(within(menu).queryByRole('menuitem', { name: /Ana Pérez/ })).toBeNull()
    const account = within(menu).getByRole('menuitem', { name: /Mi cuenta/ })
    expect(account.getAttribute('aria-disabled')).toBe('true')
    expect(account.textContent).toContain('Próximamente')
    expect(account.getAttribute('href')).toBeNull()
    const language = within(menu).getByRole('group', { name: 'Idioma' })
    const theme = within(menu).getByRole('group', { name: 'Tema' })
    const signOut = within(menu).getByRole('menuitem', { name: 'Cerrar sesión' })
    const order = [header, account, language, theme, signOut]
    for (const [first, second] of order.slice(1).map((node, i) => [order[i], node]))
      expect(first?.compareDocumentPosition(second as Node)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(within(menu).getAllByRole('separator')).toHaveLength(3)
    const themes = within(theme).getAllByRole('menuitemradio')
    expect(themes.map((item) => item.getAttribute('aria-label'))).toEqual([
      'Claro',
      'Oscuro',
      'Como el sistema',
    ])
    expect(themes.map((item) => item.getAttribute('aria-checked'))).toEqual([
      'false',
      'false',
      'true',
    ])
  })

  it('@id:companies-279-1 «CA» switches to Catalan with the menu open and the focus on it', async () => {
    stubSystem()
    const sent: unknown[] = []
    await openHome(languageApi({ sent }))
    const { menu } = await openAccountMenu(/Ana/)

    await userEvent.click(within(menu).getByRole('menuitemradio', { name: 'Català' }))

    await waitFor(() => expect(document.documentElement.lang).toBe('ca'))
    expect(sent).toEqual([{ language: 'ca' }])
    const catalan = within(screen.getByRole('menu')).getByRole('menuitemradio', { name: 'Català' })
    expect(catalan.textContent).toBe('CA')
    expect(catalan.getAttribute('aria-checked')).toBe('true')
    expect(document.activeElement).toBe(catalan)
    // The shell's empty new-version live region is also a status: only a notice with text counts.
    const notices = screen.queryAllByRole('status', { hidden: true })
    expect(notices.filter((notice) => notice.textContent?.trim())).toEqual([])
  })

  it('@id:companies-279-2 «Reintentar» in the toast asks for the same language again', async () => {
    stubSystem()
    const sent: unknown[] = []
    let calls = 0
    await openHome(
      languageApi({
        sent,
        patch: (body) =>
          calls++ === 0
            ? new Response('down', { status: 503 })
            : Response.json({ ...ANA, ...body }),
      }),
    )
    const { menu } = await openAccountMenu(/Ana/)
    await userEvent.click(within(menu).getByRole('menuitemradio', { name: 'English' }))
    const toast = await expectLanguageToast(menu)
    expectSpanishUnchanged(menu)
    expect(within(toast).getByRole('button', { name: 'Cerrar aviso', hidden: true })).toBeTruthy()

    await userEvent.click(within(toast).getByRole('button', { name: 'Reintentar', hidden: true }))

    expect(await screen.findByText('Welcome to Northwind Logistics')).toBeTruthy()
    expect(sent).toEqual([{ language: 'en' }, { language: 'en' }])
  })

  it('«Reintentar» while another language is saving does not send a second request', async () => {
    stubSystem()
    const sent: unknown[] = []
    let release = () => {}
    await openHome(
      languageApi({
        sent,
        patch: (body) =>
          body.language === 'en'
            ? new Response('down', { status: 503 })
            : new Promise((resolve) => {
                release = () => resolve(Response.json({ ...ANA, ...body }))
              }),
      }),
    )
    const { menu } = await openAccountMenu(/Ana/)
    await userEvent.click(within(menu).getByRole('menuitemradio', { name: 'English' }))
    const toast = await expectLanguageToast(menu)
    await userEvent.click(within(menu).getByRole('menuitemradio', { name: 'Català' }))
    await waitFor(() => expect(sent).toEqual([{ language: 'en' }, { language: 'ca' }]))

    await userEvent.click(within(toast).getByRole('button', { name: 'Reintentar', hidden: true }))

    expect(sent).toEqual([{ language: 'en' }, { language: 'ca' }])
    release()
    await waitFor(() => expect(document.documentElement.lang).toBe('ca'))
  })

  it('@id:companies-279-3 «Oscuro» applies at once and is kept in the browser, with the menu open', async () => {
    stubSystem()
    await openHome(languageApi())
    const { menu } = await openAccountMenu(/Ana/)

    await userEvent.click(within(menu).getByRole('menuitemradio', { name: 'Oscuro' }))

    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(localStorage.getItem('workampo:theme')).toBe('dark')
    const dark = within(screen.getByRole('menu')).getByRole('menuitemradio', { name: 'Oscuro' })
    expect(dark.getAttribute('aria-checked')).toBe('true')
    expect(screen.queryByRole('alert', { hidden: true })).toBeNull()
    expect(screen.getByText(HOME)).toBeTruthy()
  })

  it('@id:companies-279-4 «Como el sistema» is the default and follows the system', async () => {
    const setSystemDark = stubSystem()
    await openHome(languageApi())
    const { menu } = await openAccountMenu(/Ana/)
    const system = within(menu).getByRole('menuitemradio', { name: 'Como el sistema' })
    expect(system.getAttribute('aria-checked')).toBe('true')

    setSystemDark(true)

    await waitFor(() => expect(document.documentElement.classList.contains('dark')).toBe(true))
  })

  it('a browser that refuses storage still changes the theme for this visit', async () => {
    stubSystem()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('The operation is insecure.', 'SecurityError')
    })
    await openHome(languageApi())
    const { menu } = await openAccountMenu(/Ana/)

    await userEvent.click(within(menu).getByRole('menuitemradio', { name: 'Oscuro' }))

    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(screen.queryByRole('alert', { hidden: true })).toBeNull()
    expect(within(screen.getByRole('menu')).getByRole('group', { name: 'Tema' })).toBeTruthy()
  })
})

function expectSpanishUnchanged(menu: HTMLElement) {
  expect(screen.getByText(HOME)).toBeTruthy()
  expect(
    within(menu).getByRole('menuitemradio', { name: 'Español' }).getAttribute('aria-checked'),
  ).toBe('true')
  expect(document.documentElement.lang).toBe('es')
}

// The browser asks for English, so Spanish can only come from the company or the account.
describe('the company language', () => {
  beforeEach(async () => {
    await initI18n(['en-US'])
  })

  afterEach(async () => {
    setCookie(`${LANGUAGE_COOKIE}=; Secure; Path=/; Max-Age=0`)
    await initI18n(['es-ES'])
  })

  it('@id:access-94-4 without a saved language the company default wins over the browser', async () => {
    renderApp({ path: '/c/northwind', answer: languageApi({ defaultLanguage: 'es' }) })

    expect(await screen.findByText(HOME)).toBeTruthy()
    expect(document.documentElement.lang).toBe('es')
  })

  it('@id:access-94-3 my saved language wins over the company default', async () => {
    renderApp({
      path: '/c/northwind',
      answer: languageApi({ language: 'ca', defaultLanguage: 'es' }),
    })

    expect(await screen.findByText('Et donem la benvinguda a Northwind Logistics')).toBeTruthy()
    expect(document.documentElement.lang).toBe('ca')
  })

  it('@id:access-94-2 a me without its language, as the sign-in leaves when GET /api/me fails, keeps the cookie and saves nothing', async () => {
    setCookie(`${LANGUAGE_COOKIE}=ca; Secure; Path=/`)
    const sent: unknown[] = []
    const api = languageApi({ sent })
    renderApp({
      path: '/c/northwind',
      answer: (request) =>
        new URL(request.url).pathname === '/api/me' && request.method === 'GET'
          ? Response.json(ANA)
          : api(request),
    })

    expect(await screen.findByText(HOME)).toBeTruthy()
    expect(sent).toEqual([])
    expect(document.cookie).toContain(`${LANGUAGE_COOKIE}=ca`)
  })

  it('@id:access-94-4 a cookie whose copy failed loses to the company default', async () => {
    setCookie(`${LANGUAGE_COOKIE}=ca; Secure; Path=/`)
    renderApp({
      path: '/c/northwind',
      answer: languageApi({
        defaultLanguage: 'es',
        patch: () => new Response('down', { status: 503 }),
      }),
    })

    expect(await screen.findByText(HOME)).toBeTruthy()
    expect(document.documentElement.lang).toBe('es')
  })
})

describe('«Sobre worKampo»', () => {
  const VERSION = '3fa9c1e07b2d'
  const BUILD_DATE = '2026-12-04T09:30:00Z'

  async function openAboutMenu(options: { buildDate?: string } = { buildDate: BUILD_DATE }) {
    renderApp({
      path: '/c/northwind',
      answer: shellApi(),
      version: VERSION,
      ...(options.buildDate && { buildDate: options.buildDate }),
    })
    await screen.findByText(HOME)
    const [about] = await screen.findAllByRole('button', { name: 'Sobre worKampo' })
    if (!about) throw new Error('no «Sobre worKampo» button')
    about.focus()
    await userEvent.keyboard('{Enter}')
    return screen.findByRole('menu')
  }

  afterEach(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined })
  })

  it('@id:companies-266-1 the platform menu shows the version of the web, away from the account menu', async () => {
    const menu = await openAboutMenu()

    const line = within(menu).getByRole('menuitem', { name: /Versión del/ })
    expect(line.textContent).toContain('Versión del 4 dic 2026 · 3fa9c1e07b2d')
    const { menu: account } = await openAccountMenu(/Ana/)
    expect(within(account).queryByText(/Versión del|Novedades/)).toBeNull()
  })

  it('@id:companies-266-2 copies the whole version and says so', async () => {
    const writeText = vi.fn(async () => {})
    const menu = await openAboutMenu()
    // setup() installs its own clipboard; the stub goes after it.
    const user = userEvent.setup()
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })

    await user.click(within(menu).getByRole('menuitem', { name: /Versión del/ }))

    expect(writeText).toHaveBeenCalledWith(VERSION)
    // The result is a toast of the app, outside the closed menu.
    expect((await screen.findByText('Versión copiada')).closest('[role="status"]')).toBeTruthy()
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  })

  it('@id:companies-266-4 says so when the browser refuses to copy and leaves the version to select', async () => {
    const menu = await openAboutMenu()
    const user = userEvent.setup()
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined })

    await user.click(within(menu).getByRole('menuitem', { name: /Versión del/ }))

    // jsdom keeps the popover closed (hidden): no popover API.
    expect((await screen.findByRole('alert', { hidden: true })).textContent).toContain(
      'No se ha podido copiar',
    )
    // The menu stays open, with the version as plain text to select.
    expect(within(menu).getByText(VERSION, { exact: true }).getAttribute('role')).toBeNull()
  })

  it('@id:companies-266-3 «Novedades» opens the public changelog in another tab', async () => {
    const menu = await openAboutMenu()

    const link = within(menu).getByRole('menuitem', { name: 'Novedades' })
    expect(link.getAttribute('href')).toBe('/es/docs/changelog')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toContain('noopener')
  })

  it('marks what does not exist yet as disabled', async () => {
    const menu = await openAboutMenu()

    for (const name of [/Ayuda/, /Informar de un problema/, /Privacidad/, /Términos/]) {
      const item = within(menu).getByRole('menuitem', { name })
      expect(item.getAttribute('aria-disabled')).toBe('true')
      expect(item.textContent).toContain('Próximamente')
    }
  })

  it('shows no version line when the build has no date', async () => {
    const menu = await openAboutMenu({})

    expect(within(menu).queryByText(/Versión del/)).toBeNull()
    expect(within(menu).getByRole('menuitem', { name: 'Novedades' })).toBeTruthy()
  })
})
