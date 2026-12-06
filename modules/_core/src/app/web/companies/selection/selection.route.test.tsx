import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../_shared/i18n/i18n'
import { problem, renderApp, sessionEndsAfterFirstMe } from '../../_shared/testing/render-app'

// The first visit downloads the lazy screen and its translations; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

afterEach(cleanup)

type Item = { name: string; slug: string; url: string }

const company = (name: string, slug: string): Item => ({
  name,
  slug,
  url: `${window.location.origin}/c/${slug}/`,
})

// In the API's raw order, which is not how people read them.
const NORTHWIND = company('Northwind', 'northwind')
const MINE = [
  NORTHWIND,
  company('Sol Bakery', 'sol-bakery'),
  company('Ábaco', 'abaco'),
  company('Clínica Norte', 'clinica-norte'),
]
const ROLE = /propietari|administrador|miembro|lector|owner|admin|member|viewer/i

// Signed in as ana@example.com, a member of `companies`.
function pickerApi(companies: Item[] = MINE, { list }: { list?: () => Response } = {}) {
  return (request: Request) => {
    const { pathname } = new URL(request.url)
    if (pathname === '/api/me')
      return Response.json({ id: 'u1', email: 'ana@example.com', name: 'Ana' })
    if (pathname === '/api/companies' && request.method === 'GET')
      return list?.() ?? Response.json({ items: companies, total: companies.length })
    if (pathname === '/api/sessions/current') return new Response(null, { status: 204 })
    const slug = /^\/api\/t\/([^/]+)\/$/.exec(pathname)?.[1]
    const found = companies.find((c) => c.slug === slug)
    if (found) return Response.json({ name: found.name, slug: found.slug, role: 'owner' })

    return problem({ status: 404, code: 'companies.not_found' })
  }
}

// The links to companies, in page order, by the company each names.
async function companyLinks(names: string[]) {
  await screen.findByRole('link', { name: new RegExp(names[0] ?? '') })
  return screen
    .getAllByRole('link')
    .map((link) => names.find((name) => link.textContent?.includes(name)))
    .filter(Boolean)
}

describe('the company picker, /companies', () => {
  it('@id:companies-91-2 lists my companies in alphabetical order, with name and address, and no role', async () => {
    renderApp({ path: '/companies', answer: pickerApi() })

    expect(await companyLinks(MINE.map((c) => c.name))).toEqual([
      'Ábaco',
      'Clínica Norte',
      'Northwind',
      'Sol Bakery',
    ])
    for (const { slug } of MINE)
      expect(screen.getByText(`/c/${slug}`, { exact: false })).toBeTruthy()
    expect(screen.queryByText(ROLE)).toBeNull()
  })

  it.fails('@id:companies-280-1 shows my account under the card and no longer «Has entrado como» nor a sign-out button', async () => {
    renderApp({ path: '/companies', answer: pickerApi() })

    const create = await screen.findByRole('link', { name: 'Crear una empresa nueva' })
    expect(document.body.textContent).not.toContain('Has entrado como')
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).toBeNull()
    expect(screen.queryByRole('banner')).toBeNull()
    const account = screen.getByRole('button', { name: /ana@example\.com/ })
    expect(account.getAttribute('aria-haspopup')).toBe('menu')
    expect(create.compareDocumentPosition(account) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it.fails('@id:companies-280-1 while the account loads the slot is there, empty and 44 px high, with no account button', async () => {
    renderApp({
      path: '/companies',
      answer: (request) =>
        new URL(request.url).pathname === '/api/me'
          ? new Promise<Response>(() => {})
          : pickerApi()(request),
    })

    const card = await waitFor(() => {
      const found = document.querySelector('[data-slot="card"]')
      if (!found) throw new Error('the card is not there yet')
      return found
    })

    const slot = screen.getByRole('main').lastElementChild
    expect(card.contains(slot)).toBe(false)
    expect(slot?.className).toMatch(/(^|\s)(min-)?h-11(\s|$)/)
    expect(slot?.textContent).toBe('')
    expect(screen.queryByRole('button', { name: /@/ })).toBeNull()
  })

  it.fails('@id:companies-280-1 the account opens the user menu with language, theme and «Cerrar sesión», without «Mi cuenta»', async () => {
    renderApp({ path: '/companies', answer: pickerApi() })

    await userEvent.click(await screen.findByRole('button', { name: /ana@example\.com/ }))

    const menu = await screen.findByRole('menu')
    expect(within(menu).getByRole('group', { name: 'Idioma' })).toBeTruthy()
    expect(within(menu).getByRole('group', { name: 'Tema' })).toBeTruthy()
    expect(within(menu).getByRole('menuitem', { name: 'Cerrar sesión' })).toBeTruthy()
    expect(within(menu).queryByText(/Mi cuenta/)).toBeNull()
  })

  it.fails('@id:companies-280-1 an account without a name shows its email only, once, in the menu header', async () => {
    renderApp({
      path: '/companies',
      answer: (request) =>
        new URL(request.url).pathname === '/api/me'
          ? Response.json({ id: 'u1', email: 'ana@example.com', name: null })
          : pickerApi()(request),
    })

    await userEvent.click(await screen.findByRole('button', { name: /ana@example\.com/ }))

    const menu = await screen.findByRole('menu')
    expect(within(menu).getAllByText('ana@example.com')).toHaveLength(1)
  })

  it.fails('@id:companies-280-1 a long email is cut inside the pill, read in its own direction, and whole in the menu', async () => {
    const email = `ana@${'a'.repeat(50)}.${'b'.repeat(50)}.example.com`
    renderApp({
      path: '/companies',
      answer: (request) =>
        new URL(request.url).pathname === '/api/me'
          ? Response.json({ id: 'u1', email, name: 'Ana' })
          : pickerApi()(request),
    })

    const account = await screen.findByRole('button', { name: new RegExp(email) })

    const text = within(account).getByText(email)
    expect(text.getAttribute('dir')).toBe('auto')
    expect(text.className).toMatch(/truncate/)
    await userEvent.click(account)
    expect(within(await screen.findByRole('menu')).getByText(email)).toBeTruthy()
  })

  it.fails('@id:companies-280-2 «Cerrar sesión» in the account menu signs out and leads to /login', async () => {
    const asked: string[] = []
    const api = pickerApi()
    const { router } = renderApp({
      path: '/companies',
      answer: (request) => {
        asked.push(`${request.method} ${new URL(request.url).pathname}`)
        return api(request)
      },
    })

    await userEvent.click(await screen.findByRole('button', { name: /ana@example\.com/ }))
    await userEvent.click(
      within(await screen.findByRole('menu')).getByRole('menuitem', { name: 'Cerrar sesión' }),
    )

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(asked).toContain('DELETE /api/sessions/current')
  })

  it.fails('@id:access-96-14 a sign-out that fails says so in the toast and lets the person try again', async () => {
    const api = pickerApi()
    renderApp({
      path: '/companies',
      answer: (request) =>
        request.method === 'DELETE' ? new Response('down', { status: 503 }) : api(request),
    })
    await userEvent.click(await screen.findByRole('button', { name: /ana@example\.com/ }))
    const menu = await screen.findByRole('menu')

    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Cerrar sesión' }))

    const toast = await screen.findByRole('alert', { hidden: true })
    expect(toast.textContent).toContain('Algo ha fallado. Vuelve a intentarlo.')
    expect(within(menu).queryByRole('alert')).toBeNull()
    const item = within(menu).getByRole('menuitem', { name: 'Cerrar sesión' })
    expect(item.getAttribute('aria-disabled')).not.toBe('true')
  })

  it('@id:companies-91-2 each company links to the url the API gives', async () => {
    renderApp({ path: '/companies', answer: pickerApi() })

    const link = await screen.findByRole('link', { name: /Sol Bakery/ })

    expect(link.getAttribute('href')).toMatch(/\/c\/sol-bakery\/?$/)
  })

  it('@id:companies-91-2 a company name with markup is shown as text', async () => {
    const name = '<img src=x onerror=alert(1)> Ñandú 日本'
    renderApp({ path: '/companies', answer: pickerApi([company(name, 'nandu'), NORTHWIND]) })

    expect(await screen.findByText(name)).toBeTruthy()
    expect(document.querySelector('img[src="x"]')).toBeNull()
    expect(document.querySelector('[onerror]')).toBeNull()
  })

  it('@id:companies-91-2 an email with markup is shown as text', async () => {
    renderApp({
      path: '/companies',
      answer: (request) =>
        new URL(request.url).pathname === '/api/me'
          ? Response.json({
              id: 'u1',
              email: '<img src=x onerror=alert(1)>@example.com',
              name: 'Ana',
            })
          : pickerApi()(request),
    })

    await screen.findByRole('link', { name: /Northwind/ })
    expect(document.body.textContent).toContain('<img src=x onerror=alert(1)>@example.com')
    expect(document.querySelector('img[src="x"]')).toBeNull()
  })

  it('@id:companies-91-4 choosing a company leads to it', async () => {
    const { router } = renderApp({ path: '/companies', answer: pickerApi() })

    await userEvent.click(await screen.findByRole('link', { name: /Sol Bakery/ }))

    expect(await screen.findByText('Bienvenido a Sol Bakery')).toBeTruthy()
    expect(router.state.location.pathname).toMatch(/^\/c\/sol-bakery\/?$/)
  })

  it('@id:companies-91-5 "Crear una empresa nueva" leads to the creation form', async () => {
    const { router } = renderApp({ path: '/companies', answer: pickerApi() })

    await userEvent.click(await screen.findByRole('link', { name: 'Crear una empresa nueva' }))

    expect(await screen.findByLabelText('Nombre de la empresa')).toBeTruthy()
    expect(router.state.location.pathname).toBe('/companies/new')
  })

  it('@id:companies-91-3 with no company the picker stays, empty, with the way to create one', async () => {
    const { router } = renderApp({ path: '/companies', answer: pickerApi([]) })

    expect(await screen.findByRole('link', { name: 'Crear una empresa nueva' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/companies')
  })

  it('@id:companies-91-2 without a session it leads to /login and back to the picker', async () => {
    const { router } = renderApp({
      path: '/companies',
      answer: () => problem({ status: 401, code: 'access.unauthenticated' }),
    })

    expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/login')
    expect(router.state.location.search).toEqual({ returnTo: '/companies' })
  })

  it('@id:companies-91-2 a session that expired while me was cached leads to /login', async () => {
    const { router } = renderApp({
      path: '/companies',
      answer: sessionEndsAfterFirstMe(
        pickerApi(MINE, { list: () => problem({ status: 401, code: 'access.unauthenticated' }) }),
      ),
    })

    expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
  })

  it('@id:companies-91-2 a session that expires with the list on screen leads to /login', async () => {
    let expired = false
    const api = pickerApi()
    const { router, queryClient } = renderApp({
      path: '/companies',
      answer: (request) =>
        expired ? problem({ status: 401, code: 'access.unauthenticated' }) : api(request),
    })
    await screen.findByRole('link', { name: /Northwind/ })

    expired = true
    await queryClient.refetchQueries({ type: 'active' })

    expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/login')
    expect(router.state.location.search).toEqual({ returnTo: '/companies' })
  })
})
