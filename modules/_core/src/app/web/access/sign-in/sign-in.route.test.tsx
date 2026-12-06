// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
// jsdom keeps a __Host- cookie only on an https page; on http it drops it without a word.
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { initI18n } from '../../_shared/i18n/i18n'
import { problem, renderApp, sessionEndsAfterFirstMe } from '../../_shared/testing/render-app'

// The first visit downloads the lazy screen and its translations; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

afterEach(cleanup)

// Texts load through the real loader, unless a test holds or fails a language's load.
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

describe('signing in with a code', () => {
  it('@id:access-96-1 the email leads to the code screen, which names it', async () => {
    renderApp({ path: '/login', answer: signInApi })

    await userEvent.type(await screen.findByRole('textbox'), 'ana@example.com')
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }))

    expect(await screen.findByText('ana@example.com')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Reenviar código' })).toBeTruthy()
  })

  it('@id:access-96-3 a wrong code says so and keeps the way to ask for another', async () => {
    renderApp({ path: '/login', answer: signInApi })
    await userEvent.type(await screen.findByRole('textbox'), 'ana@example.com')
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }))

    await userEvent.type(await screen.findByRole('textbox'), '111111{Enter}')

    expect(await screen.findByText(/no es válido/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Reenviar código' })).toBeTruthy()
  })

  it('@id:access-96-2 the right code of a new account signs in and lands on the creation form', async () => {
    const { router } = renderApp({ path: '/login', answer: accountApi() })

    await signInWithCode()

    expect(await screen.findByLabelText('Nombre de la empresa')).toBeTruthy()
    expect(router.state.location.pathname).toBe('/companies/new')
    expect(screen.queryByText('Aún no perteneces a ninguna empresa')).toBeNull()
  })

  it('@id:companies-91-1 with one company the code leads to it', async () => {
    const { router } = renderApp({ path: '/login', answer: accountApi([NORTHWIND]) })

    await signInWithCode()

    expect(await screen.findByText('Bienvenido a Northwind')).toBeTruthy()
    expect(router.state.location.pathname).toMatch(/^\/c\/northwind\/?$/)
  })

  it('@id:companies-91-2 with several companies the code leads to the picker', async () => {
    const { router } = renderApp({ path: '/login', answer: accountApi([NORTHWIND, SOL_BAKERY]) })

    await signInWithCode()

    expect(await screen.findByRole('link', { name: /Sol Bakery/ })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/companies')
  })

  it('@id:access-91-1 the code comes back to the page I opened', async () => {
    for (const returnTo of ['/c/northwind/settings', '/c/northwind/members?page=2']) {
      const { router } = renderApp({
        path: `/login?returnTo=${encodeURIComponent(returnTo)}`,
        answer: accountApi([NORTHWIND, SOL_BAKERY]),
      })

      await signInWithCode()

      await waitFor(() => expect(pathOf(router), returnTo).toBe(returnTo))
      cleanup()
    }
  })

  it('@id:access-91-1 "Usar otro email" keeps the way back', async () => {
    const { router } = renderApp({
      path: `/login?returnTo=${encodeURIComponent('/c/northwind/settings')}`,
      answer: accountApi(),
    })
    await userEvent.type(await screen.findByRole('textbox'), 'ana@example.com')
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }))

    await userEvent.click(await screen.findByRole('link', { name: 'Usar otro email' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(router.state.location.search).toEqual({ returnTo: '/c/northwind/settings' })
  })

  it('@id:access-91-2 the Google link carries the way back', async () => {
    renderApp({
      path: `/login?returnTo=${encodeURIComponent('/c/northwind/settings')}`,
      answer: accountApi(),
    })

    const google = await screen.findByRole('link', { name: 'Continuar con Google' })

    expect(google.getAttribute('href')).toBe(
      `/api/sessions/google?returnTo=${encodeURIComponent('/c/northwind/settings')}`,
    )
  })

  it('@id:access-91-2 without a way back the Google link is the plain start', async () => {
    renderApp({ path: '/login', answer: accountApi() })

    const google = await screen.findByRole('link', { name: 'Continuar con Google' })

    expect(google.getAttribute('href')).toBe('/api/sessions/google')
  })

  for (const returnTo of [
    'https://otro-sitio.example.com',
    '//otro-sitio.example.com',
    '/\\otro-sitio.example.com',
    'javascript:alert(1)',
    '/login',
    '/api/me',
  ])
    it(`@id:access-91-3 the way back ${JSON.stringify(returnTo)} is ignored: the code leads where signing in leads`, async () => {
      const { router } = renderApp({
        path: `/login?returnTo=${encodeURIComponent(returnTo)}`,
        answer: accountApi(),
      })
      const google = await screen.findByRole('link', { name: 'Continuar con Google' })
      expect(google.getAttribute('href')).toBe('/api/sessions/google')

      await signInWithCode()

      expect(await screen.findByLabelText('Nombre de la empresa')).toBeTruthy()
      expect(router.state.location.pathname).toBe('/companies/new')
    })

  it('@id:access-91-3 an unsafe way back in the history state is ignored too', async () => {
    const { router } = renderApp({ path: '/login', answer: accountApi() })
    await screen.findByRole('textbox')
    await router.navigate({
      to: '/login/code',
      state: { signInEmail: 'ana@example.com', signInReturnTo: '//otro-sitio.example.com' },
    })

    await userEvent.type(await screen.findByRole('textbox'), '424242{Enter}')

    expect(await screen.findByLabelText('Nombre de la empresa')).toBeTruthy()
    expect(router.state.location.pathname).toBe('/companies/new')
  })

  it('@id:access-96-15 without a session / goes to /login', async () => {
    const { router } = renderApp({ path: '/', answer: signInApi })

    expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/login')
  })

  it('@id:access-96-16 asks for no password', async () => {
    renderApp({ path: '/login', answer: signInApi })

    await screen.findByRole('button', { name: 'Continuar' })

    expect(document.querySelector('input[type="password"]')).toBeNull()
    expect(screen.queryByText(/contraseña/i)).toBeNull()
  })
})

// The API as the fake identity provider answers it locally; only the routes these tests use.
async function signInApi(request: Request) {
  const { pathname } = new URL(request.url)
  if (pathname === '/api/sign-in-codes') return new Response(null, { status: 202 })
  if (pathname === '/api/me') return problem({ status: 401, code: 'access.unauthenticated' })

  const { code } = await request.json<{ code: string }>()
  if (code === '424242')
    return Response.json({ user: { id: 'u1', email: 'ana@example.com' } }, { status: 201 })

  return problem({ status: 400, code: 'access.invalid_code' })
}

type Item = { name: string; slug: string; url: string }
const company = (name: string, slug: string): Item => ({
  name,
  slug,
  url: `${window.location.origin}/c/${slug}/`,
})
const NORTHWIND = company('Northwind', 'northwind')
const SOL_BAKERY = company('Sol Bakery', 'sol-bakery')

// Like signInApi, but the session exists once the right code is sent, and it holds `companies`.
function accountApi(companies: Item[] = []) {
  let signedIn = false
  return async (request: Request) => {
    const { pathname } = new URL(request.url)
    if (pathname === '/api/me')
      return signedIn
        ? Response.json({ id: 'u1', email: 'ana@example.com', name: 'Ana' })
        : problem({ status: 401, code: 'access.unauthenticated' })
    if (pathname === '/api/sessions' && request.method === 'POST') {
      const answer = await signInApi(request)
      signedIn = answer.status === 201
      return answer
    }
    if (pathname === '/api/companies' && request.method === 'GET')
      return Response.json({ items: companies, total: companies.length })
    const slug = /^\/api\/t\/([^/]+)\/$/.exec(pathname)?.[1]
    const found = companies.find((c) => c.slug === slug)
    if (found) return Response.json({ name: found.name, slug: found.slug, role: 'owner' })
    if (pathname.startsWith('/api/t/')) return problem({ status: 404, code: 'companies.not_found' })

    return signInApi(request)
  }
}

async function signInWithCode() {
  await userEvent.type(await screen.findByRole('textbox'), 'ana@example.com')
  await userEvent.click(screen.getByRole('button', { name: 'Continuar' }))
  await userEvent.type(await screen.findByRole('textbox'), '424242{Enter}')
}

const pathOf = (router: ReturnType<typeof renderApp>['router']) =>
  `${router.state.location.pathname}${router.state.location.searchStr}`

it('the email field has the focus when /login opens', async () => {
  renderApp({ path: '/login', answer: signInApi })

  const email = await screen.findByRole('textbox')

  await waitFor(() => expect(document.activeElement).toBe(email))
})

describe('/login with a session', () => {
  it('@id:access-91-1 goes straight to a safe returnTo instead of asking again', async () => {
    const { router } = renderApp({
      path: '/login?returnTo=/c/northwind/',
      answer: signedInApi([NORTHWIND, SOL_BAKERY]),
    })

    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/c\/northwind\/?$/))
  })

  it('@id:access-91-3 goes to the entry destination when returnTo is missing or unsafe', async () => {
    const { router } = renderApp({
      path: '/login?returnTo=https://otro-sitio.example.com',
      answer: signedInApi([NORTHWIND]),
    })

    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/c\/northwind\/?$/))
  })

  it('@id:access-91-4 shows the form when the cached session has expired on the server', async () => {
    const { router } = renderApp({
      path: '/login',
      answer: sessionEndsAfterFirstMe((request) =>
        new URL(request.url).pathname === '/api/me'
          ? Response.json({ id: 'u1', email: 'ana@example.com', name: 'Ana' })
          : problem({ status: 401, code: 'access.unauthenticated' }),
      ),
    })

    expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/login')
  })
})

it('a returnTo reads as a path in the URL, with its slashes unescaped', async () => {
  const { router } = renderApp({ path: '/login', answer: signInApi })

  await router.navigate({ to: '/login', search: { returnTo: '/c/northwind/' } })

  expect(router.state.location.href).toBe('/login?returnTo=/c/northwind/')
})

// Already signed in: /api/me answers the person from the start.
function signedInApi(companies: Item[]) {
  const api = accountApi(companies)
  return async (request: Request) =>
    new URL(request.url).pathname === '/api/me'
      ? Response.json({ id: 'u1', email: 'ana@example.com', name: 'Ana' })
      : api(request)
}

const LANGUAGE_COOKIE = '__Host-lang'

// Tests plant and clear the cookie by hand, as another tab or an old visit would have left it.
function setCookie(text: string) {
  // biome-ignore lint/suspicious/noDocumentCookie: the test writes the raw cookie on purpose.
  document.cookie = text
}

function held() {
  let release = () => {}
  const promise = new Promise<void>((resolve) => {
    release = resolve
  })

  return { promise, release }
}

// The option the select shows.
const shownOption = (select: HTMLElement) =>
  within(select).getByRole('option', { selected: true }).textContent

// The logo's name is split in two weights («wor» + <b>Kampo</b>), so Testing Library's own-text match cannot find it.
const logoIn = (container: HTMLElement) =>
  within(container).getAllByText((_, el) => el?.textContent === 'worKampo')[0] as HTMLElement

const languageSelect = (name: 'Language' | 'Idioma' = 'Language') =>
  screen.findByRole('combobox', { name })

// Catalan is the one language these tests have not loaded: es and en are each other's chain.
describe('choosing the language before signing in', () => {
  beforeEach(async () => {
    await initI18n(['en-US'])
  })

  afterEach(async () => {
    vi.restoreAllMocks()
    texts.gate = () => undefined
    setCookie(`${LANGUAGE_COOKIE}=; Secure; Path=/; Max-Age=0`)
    await initI18n(['es-ES'])
  })

  it('@id:access-94-1 the select shows the active language and offers each one in its own language', async () => {
    renderApp({ path: '/login', answer: signInApi })

    const select = await languageSelect()

    expect(shownOption(select)).toBe('English')
    expect(
      within(select)
        .getAllByRole('option')
        .map((option) => ({ text: option.textContent, lang: option.getAttribute('lang') })),
    ).toEqual([
      { text: 'English', lang: 'en' },
      { text: 'Español', lang: 'es' },
      { text: 'Català', lang: 'ca' },
    ])
  })

  it('@id:access-94-1 choosing «Español» switches the page, keeps the email and the focus, and keeps the choice', async () => {
    renderApp({ path: '/login', answer: signInApi })
    const email = await screen.findByRole('textbox')
    await userEvent.type(email, 'ana@example.com')
    const select = await languageSelect()
    select.focus()

    await userEvent.selectOptions(select, 'es')

    expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('ana@example.com')
    expect(document.activeElement).toBe(await languageSelect('Idioma'))
    expect(document.cookie).toContain(`${LANGUAGE_COOKIE}=es`)
    await waitFor(() => expect(document.title).toBe('Entrar · worKampo'))
  })

  it('@id:access-94-1 the tab is titled in the language of the page', async () => {
    renderApp({ path: '/login', answer: signInApi })

    await waitFor(() => expect(document.title).toBe('Sign in · worKampo'))
  })

  it('@id:access-94-1 while the texts load the select is busy and the page keeps its language', async () => {
    const load = held()
    texts.gate = (language) => (language === 'ca' ? load.promise : undefined)
    renderApp({ path: '/login', answer: signInApi })
    const select = await languageSelect()

    await userEvent.selectOptions(select, 'ca')

    await waitFor(() => expect(select.getAttribute('aria-busy')).toBe('true'))
    expect(screen.getByRole('button', { name: 'Continue' })).toBeTruthy()
    load.release()
    expect(await screen.findByRole('button', { name: 'Continua' })).toBeTruthy()
    expect((await languageSelect('Idioma')).getAttribute('aria-busy')).not.toBe('true')
  })

  it('@id:access-94-1 of several quick changes the last one wins', async () => {
    const catalan = held()
    texts.gate = (language) => (language === 'ca' ? catalan.promise : undefined)
    renderApp({ path: '/login', answer: signInApi })
    const select = await languageSelect()

    await userEvent.selectOptions(select, 'ca')
    await userEvent.selectOptions(select, 'es')
    expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
    catalan.release()
    await catalan.promise

    // Once Catalan has loaded, a change that did not lose to the later one would show here.
    await waitFor(() => expect(document.cookie).toContain(`${LANGUAGE_COOKIE}=es`))
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeTruthy()
    expect(shownOption(await languageSelect('Idioma'))).toBe('Español')
  })

  it('@id:access-280-1 the language select is in the top bar, after the logo and before the card', async () => {
    renderApp({ path: '/login', answer: signInApi })

    const select = await languageSelect()

    const banner = screen.getByRole('banner')
    expect(logoIn(banner)).toBeTruthy()
    expect(banner.contains(select)).toBe(true)
    expect(screen.getByRole('main').contains(select)).toBe(false)
    const logo = logoIn(banner)
    const heading = screen.getByRole('heading', { level: 1 })
    const follows = (a: Node, b: Node) =>
      a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING
    expect(follows(logo, select)).toBeTruthy()
    expect(follows(select, heading)).toBeTruthy()
    // The Card carries `data-slot="card"`: the select is outside it, before its task.
    const card = document.querySelector('[data-slot="card"]')
    expect(card?.contains(heading)).toBe(true)
    expect(card?.contains(select)).toBe(false)
    expect(screen.getByRole('main').getElementsByTagName('select')).toHaveLength(0)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  })

  it('@id:access-280-1 the initial focus stays on the first field, not on the language select', async () => {
    renderApp({ path: '/login', answer: signInApi })

    const field = await screen.findByRole('textbox')

    await waitFor(() => expect(document.activeElement).toBe(field))
  })

  it('@id:access-94-1 texts that fail to load leave the previous language, an alert, and no cookie', async () => {
    texts.gate = (language) =>
      language === 'ca' ? Promise.reject(new Error('offline')) : undefined
    renderApp({ path: '/login', answer: signInApi })
    const select = await languageSelect()

    await userEvent.selectOptions(select, 'ca')

    expect((await screen.findByRole('alert')).textContent).toBe('Something went wrong. Try again.')
    expect(shownOption(select)).toBe('English')
    expect(screen.getByRole('button', { name: 'Continue' })).toBeTruthy()
    expect(document.cookie).not.toContain(LANGUAGE_COOKIE)
  })

  it('@id:access-280-1 the failure of the language shows the alert inside the card, above the form', async () => {
    texts.gate = (language) =>
      language === 'ca' ? Promise.reject(new Error('offline')) : undefined
    renderApp({ path: '/login', answer: signInApi })

    await userEvent.selectOptions(await languageSelect(), 'ca')

    const alert = await screen.findByRole('alert')
    const card = document.querySelector('[data-slot="card"]')
    expect(card?.contains(alert)).toBe(true)
    expect(
      alert.compareDocumentPosition(screen.getByRole('textbox')) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('@id:access-94-1 a browser that refuses the cookie still switches for this visit, without an alert', async () => {
    vi.spyOn(document, 'cookie', 'set').mockImplementation(() => {
      throw new DOMException('The operation is insecure.', 'SecurityError')
    })
    renderApp({ path: '/login', answer: signInApi })

    await userEvent.selectOptions(await languageSelect(), 'es')

    expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('@id:access-280-1 the email field keeps the first focus, and the select, in the bar, comes before it in the tab order', async () => {
    renderApp({ path: '/login', answer: signInApi })
    const email = await screen.findByRole('textbox')
    const select = await languageSelect()
    await waitFor(() => expect(document.activeElement).toBe(email))

    await userEvent.tab({ shift: true })

    expect(document.activeElement).toBe(select)
  })

  it('@id:access-94-1 on the code screen choosing «Español» keeps the typed code', async () => {
    renderApp({ path: '/login', answer: signInApi })
    await userEvent.type(await screen.findByRole('textbox'), 'ana@example.com')
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await screen.findByRole('button', { name: 'Resend code' })
    await userEvent.type(screen.getByRole('textbox'), '4242')

    await userEvent.selectOptions(await languageSelect(), 'es')

    expect(await screen.findByRole('button', { name: 'Reenviar código' })).toBeTruthy()
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('4242')
    await waitFor(() => expect(document.title).toBe('Revisa tu email · worKampo'))
  })

  it('@id:access-94-5 with the browser in French the select shows «English»', async () => {
    await initI18n(['fr-FR'])
    renderApp({ path: '/login', answer: signInApi })

    const select = await languageSelect()

    expect(shownOption(select)).toBe('English')
    expect(document.documentElement.lang).toBe('en')
  })
})

// The footer of the screens before a session, in Spanish (ticket 280, round 6).
describe('the legal footer before signing in', () => {
  const YEAR = new Date().getFullYear()
  const LEGAL = `© ${YEAR} worKampo · Al continuar, aceptas los Términos y la Política de privacidad.`

  beforeEach(async () => {
    await initI18n(['es-ES'])
  })

  function expectLegalFooter() {
    const footer = screen.getByRole('contentinfo')
    expect(footer.textContent?.replace(/\s+/g, ' ').trim()).toBe(LEGAL)
    // «Términos» and «Política de privacidad» are text until the legal pages exist.
    expect(within(footer).queryAllByRole('link')).toHaveLength(0)
    expect(screen.getByRole('main').contains(footer)).toBe(false)
  }

  it('@id:access-280-2 the sign-in screen ends with the notice that continuing accepts the terms', async () => {
    renderApp({ path: '/login', answer: signInApi })
    await screen.findByRole('textbox')

    expectLegalFooter()
  })

  it('@id:access-280-2 the code screen has the same footer and the language select in the bar', async () => {
    renderApp({ path: '/login', answer: signInApi })
    await userEvent.type(await screen.findByRole('textbox'), 'ana@example.com')
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    await screen.findByRole('button', { name: 'Reenviar código' })

    expectLegalFooter()
    expect(
      within(screen.getByRole('banner')).getByRole('combobox', { name: 'Idioma' }),
    ).toBeTruthy()
  })
})
