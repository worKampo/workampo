// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
// jsdom keeps a __Host- cookie only on an https page; on http it drops it without a word.

import { cleanup, configure, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { initI18n } from '../../_shared/i18n/i18n'
import { homeOf } from '../../_shared/testing/_shared/home-of'
import { problem, renderApp } from '../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../_shared/testing/_shared/warm-app'

// The first visit downloads the lazy screen and its translations; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

type Item = { name: string; slug: string; url: string }

const company = (name: string, slug: string): Item => ({
  name,
  slug,
  url: `${window.location.origin}/c/${slug}/`,
})

// Signed in as Ana, a member of `companies`; asked paths are recorded.
function homeApi(companies: Item[], asked: string[] = []) {
  return (request: Request) => {
    const { pathname, search } = new URL(request.url)
    asked.push(`${request.method} ${pathname}${search}`)
    if (pathname === '/api/me')
      return Response.json({ id: 'u1', email: 'ana@example.com', name: 'Ana' })
    if (pathname === '/api/companies' && request.method === 'GET')
      return Response.json({ items: companies, total: companies.length })
    const slug = /^\/api\/t\/([^/]+)\/$/.exec(pathname)?.[1]
    const found = companies.find((c) => c.slug === slug)
    if (found) return Response.json({ name: found.name, slug: found.slug, role: 'owner' })

    return problem({ status: 404, code: 'companies.not_found' })
  }
}

describe('the start, /home', () => {
  it('@id:companies-91-7 with one company it leads to that company', async () => {
    const { router } = renderApp({
      path: '/home',
      answer: homeApi([company('Northwind', 'northwind')]),
    })

    expect(await homeOf('Northwind')).toBeTruthy()
    expect(router.state.location.pathname).toMatch(/^\/c\/northwind\/?$/)
  })

  it('@id:companies-91-7 with several companies it leads to the picker', async () => {
    const { router } = renderApp({
      path: '/home',
      answer: homeApi([company('Northwind', 'northwind'), company('Sol Bakery', 'sol-bakery')]),
    })

    expect(await screen.findByRole('link', { name: /Sol Bakery/ })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/companies')
  })

  it('@id:companies-91-7 with no company it leads straight to the creation form', async () => {
    const { router } = renderApp({ path: '/home', answer: homeApi([]) })

    expect(await screen.findByLabelText('Nombre de la empresa')).toBeTruthy()
    expect(router.state.location.pathname).toBe('/companies/new')
    expect(screen.queryByText('Aún no perteneces a ninguna empresa')).toBeNull()
  })

  it('@id:companies-91-7 asks the API for one page of 100 of my companies', async () => {
    const asked: string[] = []
    renderApp({ path: '/home', answer: homeApi([], asked) })

    await screen.findByLabelText('Nombre de la empresa')
    const list = asked.find((line) => line.startsWith('GET /api/companies?')) ?? ''
    const query = new URLSearchParams(list.slice(list.indexOf('?')))
    expect(Object.fromEntries(query)).toEqual({
      page: '1',
      pageSize: '100',
      sort: 'name',
    })
  })

  it('@id:companies-91-8 without a session it leads to /login, with no way back', async () => {
    const { router } = renderApp({
      path: '/home',
      answer: () => problem({ status: 401, code: 'access.unauthenticated' }),
    })

    expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(router.state.location.search).toEqual({})
  })
})

const LANGUAGE_COOKIE = '__Host-lang'

// Tests plant and clear the cookie by hand, as the login page or an old visit would have left it.
function setCookie(text: string) {
  // biome-ignore lint/suspicious/noDocumentCookie: the test writes the raw cookie on purpose.
  document.cookie = text
}

// Signed in as Ana without a saved language and without companies; PATCH /api/me answers `patch`,
// and GET /api/me then has what a successful PATCH saved, as the API does.
function copyApi({
  patch = (language: unknown) => Response.json({ ...ANA, language }),
  sent = [],
  account = ANA,
}: Partial<{ patch: (language: unknown) => Response; sent: unknown[]; account: typeof ANA }> = {}) {
  const signedIn = homeApi([])
  let saved = account
  return async (request: Request) => {
    const { pathname } = new URL(request.url)
    if (pathname !== '/api/me') return signedIn(request)
    if (request.method !== 'PATCH') return Response.json(saved)
    const body = await request.json<{ language?: unknown }>()
    sent.push(body)
    const answer = patch(body.language)
    if (answer.ok) saved = await answer.clone().json()

    return answer
  }
}

const ANA: { id: string; email: string; name: string; language: string | null } = {
  id: 'u1',
  email: 'ana@example.com',
  name: 'Ana',
  language: null,
}

// The browser asks for English, so Spanish can only come from the cookie.
describe('the start, /home, with a language chosen before signing in', () => {
  beforeEach(async () => {
    await initI18n(['en-US'])
  })

  afterEach(async () => {
    setCookie(`${LANGUAGE_COOKIE}=; Secure; Path=/; Max-Age=0`)
    await initI18n(['es-ES'])
  })

  it('@id:access-94-2 R7 copies the cookie to my account, deletes it, and stays in Spanish', async () => {
    setCookie(`${LANGUAGE_COOKIE}=es; Secure; Path=/`)
    const sent: unknown[] = []
    renderApp({ path: '/home', answer: copyApi({ sent }) })

    expect(await screen.findByLabelText('Nombre de la empresa')).toBeTruthy()
    expect(sent).toEqual([{ language: 'es' }])
    expect(document.cookie).not.toContain(LANGUAGE_COOKIE)
  })

  it('@id:access-94-2 R7 a copy that fails keeps the cookie for the next try and still shows Spanish', async () => {
    setCookie(`${LANGUAGE_COOKIE}=es; Secure; Path=/`)
    const sent: unknown[] = []
    renderApp({
      path: '/home',
      answer: copyApi({ sent, patch: () => new Response('down', { status: 503 }) }),
    })

    expect(await screen.findByLabelText('Nombre de la empresa')).toBeTruthy()
    expect(sent.length).toBeGreaterThan(0)
    expect(document.cookie).toContain(`${LANGUAGE_COOKIE}=es`)
  })

  it('@id:access-94-2 R7 a cookie left on a shared browser never overwrites a language the account has', async () => {
    setCookie(`${LANGUAGE_COOKIE}=es; Secure; Path=/`)
    const sent: unknown[] = []
    renderApp({ path: '/home', answer: copyApi({ sent, account: { ...ANA, language: 'en' } }) })

    expect(await screen.findByLabelText('Company name')).toBeTruthy()
    expect(sent).toEqual([])
    expect(document.cookie).not.toContain(LANGUAGE_COOKIE)
  })

  it('R6 an invalid cookie is never copied and leaves the browser language', async () => {
    setCookie(`${LANGUAGE_COOKIE}=fr; Secure; Path=/`)
    const sent: unknown[] = []
    renderApp({ path: '/home', answer: copyApi({ sent }) })

    expect(await screen.findByLabelText('Company name')).toBeTruthy()
    expect(sent).toEqual([])
  })
})
