import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../_shared/i18n/i18n'
import {
  problem,
  renderApp,
  sessionEndsAfterFirstMe,
} from '../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../_shared/testing/_shared/warm-app'

// The first visit downloads the lazy screen and its translations; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

type Role = 'owner' | 'admin' | 'member' | 'viewer'
// Ticket #447: each company comes with my role in it, `null` when it did not arrive (#161).
type Item = { name: string; slug: string; url: string; role: Role | null }

const company = (name: string, slug: string): Item => ({
  name,
  slug,
  url: `${window.location.origin}/c/${slug}/`,
  role: 'owner',
})

// In the API's raw order, which is not how people read them.
const NORTHWIND = company('Northwind', 'northwind')
const MINE: Item[] = [
  NORTHWIND,
  { ...company('Sol Bakery', 'sol-bakery'), role: 'member' },
  { ...company('Ábaco', 'abaco'), role: 'viewer' },
  { ...company('Clínica Norte', 'clinica-norte'), role: 'admin' },
]

// The way to create another company, whatever its text: a link to the creation form.
const createLink = () =>
  waitFor(() => {
    const link = document.querySelector<HTMLAnchorElement>('a[href="/companies/new"]')
    if (!link) throw new Error('no link to /companies/new')
    return link
  })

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

// The avatar in the top bar: a button whose accessible name includes the email.
const avatarOf = (name: RegExp) =>
  waitFor(() => within(screen.getByRole('banner')).getByRole('button', { name }))

const YEAR = new Date().getFullYear()

describe('the company picker, /companies', () => {
  it('@id:companies-315-1 the tab is titled with the screen', async () => {
    renderApp({ path: '/companies', answer: pickerApi() })

    await waitFor(() => expect(document.title).toBe('Elige una empresa · worKampo'))
  })

  it('@id:companies-91-2 lists my companies in alphabetical order, with name, my role and address', async () => {
    renderApp({ path: '/companies', answer: pickerApi() })

    expect(await companyLinks(MINE.map((c) => c.name))).toEqual([
      'Ábaco',
      'Clínica Norte',
      'Northwind',
      'Sol Bakery',
    ])
    for (const text of [
      'Lector · /c/abaco',
      'Administrador · /c/clinica-norte',
      'Propietario · /c/northwind',
      'Miembro · /c/sol-bakery',
    ])
      expect(screen.getByText(text)).toBeTruthy()
  })

  it('@id:companies-447-3 after signing in with two companies each row says my role before its address', async () => {
    const two: Item[] = [
      company('Northwind', 'northwind'),
      { ...company('Clínica Norte', 'clinica-norte'), role: 'admin' },
    ]
    renderApp({ path: '/companies', answer: pickerApi(two) })

    const clinica = await screen.findByRole('link', { name: /Clínica Norte/ })

    expect(within(clinica).getByText('Administrador · /c/clinica-norte')).toBeTruthy()
    expect(
      within(screen.getByRole('link', { name: /Northwind/ })).getByText(
        'Propietario · /c/northwind',
      ),
    ).toBeTruthy()
  })

  it('@id:companies-447-3 a company whose role did not arrive shows only its address', async () => {
    renderApp({
      path: '/companies',
      answer: pickerApi([NORTHWIND, { ...company('Half Created', 'half'), role: null }]),
    })

    const half = await screen.findByRole('link', { name: /Half Created/ })

    expect(within(half).getByText('/c/half')).toBeTruthy()
    expect(half.textContent).not.toContain(' · ')
    // The others keep theirs, so the list was read with roles.
    expect(screen.getByText('Propietario · /c/northwind')).toBeTruthy()
  })

  it('@id:companies-447-3 «Crear otra empresa» is a quiet link at the foot of the list, not the main button', async () => {
    renderApp({ path: '/companies', answer: pickerApi() })
    const last = await screen.findByRole('link', { name: /Sol Bakery/ })

    const create = screen.getByRole('link', { name: 'Crear otra empresa' })

    expect(create.getAttribute('href')).toBe('/companies/new')
    expect(last.compareDocumentPosition(create) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(create.className.split(/\s+/)).not.toContain('bg-ui')
    expect(screen.queryByRole('link', { name: 'Crear una empresa nueva' })).toBeNull()
    expect(screen.queryByRole('button', { name: /crear/i })).toBeNull()
  })

  it('outside a company the account menu says no role', async () => {
    renderApp({ path: '/companies', answer: pickerApi() })

    await userEvent.click(await avatarOf(/ana@example\.com/))

    const menu = await screen.findByRole('menu')
    expect(within(menu).getByText('ana@example.com')).toBeTruthy()
    expect(within(menu).queryByText(/ en /)).toBeNull()
    expect(within(menu).queryByText(/Propietario|Administrador|Miembro|Lector/)).toBeNull()
  })

  it('@id:companies-280-1 the avatar is the only control at the right of the top bar, with no «Has entrado como» nor a sign-out button in the card', async () => {
    renderApp({ path: '/companies', answer: pickerApi() })

    const create = await createLink()

    expect(document.body.textContent).not.toContain('Has entrado como')
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).toBeNull()
    const avatar = within(screen.getByRole('banner')).getByRole('button', {
      name: /ana@example\.com/,
    })
    expect(avatar.getAttribute('aria-haspopup')).toBe('menu')
    expect(within(screen.getByRole('banner')).queryByRole('combobox')).toBeNull()
    // The bar comes before the card in the tab order and in the page.
    expect(avatar.compareDocumentPosition(create) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByRole('main').contains(avatar)).toBe(false)
  })

  it('@id:companies-280-1 the avatar opens the user menu downwards, with the email, «Mi cuenta», language, theme and «Cerrar sesión»', async () => {
    renderApp({ path: '/companies', answer: pickerApi() })

    await userEvent.click(await avatarOf(/ana@example\.com/))

    const menu = await screen.findByRole('menu')
    expect(menu.getAttribute('data-side')).toBe('bottom')
    expect(within(menu).getByText('ana@example.com')).toBeTruthy()
    expect(within(menu).getByRole('group', { name: 'Idioma' })).toBeTruthy()
    expect(within(menu).getByRole('group', { name: 'Tema' })).toBeTruthy()
    expect(within(menu).getByRole('menuitem', { name: 'Cerrar sesión' })).toBeTruthy()
    expect(within(menu).getByRole('menuitem', { name: 'Mi cuenta' })).toBeTruthy()
  })

  it('@id:access-769-4 «Mi cuenta» of the account menu opens it without entering any company', async () => {
    const { router } = renderApp({ path: '/companies', answer: pickerApi() })
    await userEvent.click(await avatarOf(/ana@example\.com/))

    await userEvent.click(await screen.findByRole('menuitem', { name: 'Mi cuenta' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Mi cuenta' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/account')
    expect(screen.queryByRole('menu')).toBeNull()
    // No side menu: the bar of these screens.
    expect(screen.queryByRole('navigation')).toBeNull()
    expect(await avatarOf(/ana@example\.com/)).toBeTruthy()
  })

  it('@id:companies-280-1 an account without a name shows its email only, once, in the menu header', async () => {
    renderApp({
      path: '/companies',
      answer: (request) =>
        new URL(request.url).pathname === '/api/me'
          ? Response.json({ id: 'u1', email: 'ana@example.com', name: null })
          : pickerApi()(request),
    })

    await userEvent.click(await avatarOf(/ana@example\.com/))

    const menu = await screen.findByRole('menu')
    expect(within(menu).getAllByText('ana@example.com')).toHaveLength(1)
  })

  it('@id:companies-280-1 a long email is in the name of the avatar, cut with an ellipsis in the menu header and read in its own direction', async () => {
    const email = `ana@${'a'.repeat(50)}.${'b'.repeat(50)}.example.com`
    renderApp({
      path: '/companies',
      answer: (request) =>
        new URL(request.url).pathname === '/api/me'
          ? Response.json({ id: 'u1', email, name: 'Ana' })
          : pickerApi()(request),
    })

    await userEvent.click(await avatarOf(new RegExp(email)))

    const text = within(await screen.findByRole('menu')).getByText(email)
    expect(text.getAttribute('dir')).toBe('auto')
    expect(text.className).toMatch(/truncate/)
  })

  it('@id:companies-280-2 «Cerrar sesión» in the account menu signs out and leads to /login', async () => {
    const asked: string[] = []
    const api = pickerApi()
    const { router } = renderApp({
      path: '/companies',
      answer: (request) => {
        asked.push(`${request.method} ${new URL(request.url).pathname}`)
        return api(request)
      },
    })

    await userEvent.click(await avatarOf(/ana@example\.com/))
    await userEvent.click(
      within(await screen.findByRole('menu')).getByRole('menuitem', { name: 'Cerrar sesión' }),
    )

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(asked).toContain('DELETE /api/sessions/current')
  })

  it('@id:access-96-14 a sign-out that fails says so in the toast and lets the person try again', async () => {
    const api = pickerApi()
    renderApp({
      path: '/companies',
      answer: (request) =>
        request.method === 'DELETE' ? new Response('down', { status: 503 }) : api(request),
    })
    await userEvent.click(await avatarOf(/ana@example\.com/))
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
    await userEvent.click(await avatarOf(/onerror=alert\(1\)/))
    expect(
      within(await screen.findByRole('menu')).getByText(
        /<img src=x onerror=alert\(1\)>@example.com/,
      ),
    ).toBeTruthy()
    expect(document.querySelector('img[src="x"]')).toBeNull()
  })

  it('@id:companies-91-4 choosing a company leads to it', async () => {
    const { router } = renderApp({ path: '/companies', answer: pickerApi() })

    await userEvent.click(await screen.findByRole('link', { name: /Sol Bakery/ }))

    expect(await screen.findByText('Bienvenido a Sol Bakery')).toBeTruthy()
    expect(router.state.location.pathname).toMatch(/^\/c\/sol-bakery\/?$/)
  })

  it('@id:companies-91-5 the link «Crear otra empresa» leads to the creation form', async () => {
    const { router } = renderApp({ path: '/companies', answer: pickerApi() })

    await userEvent.click(await screen.findByRole('link', { name: 'Crear otra empresa' }))

    expect(await screen.findByLabelText('Nombre de la empresa')).toBeTruthy()
    expect(router.state.location.pathname).toBe('/companies/new')
  })

  it('@id:companies-91-3 with no company the picker stays, empty, with the way to create one', async () => {
    const { router } = renderApp({ path: '/companies', answer: pickerApi([]) })

    expect(await createLink()).toBeTruthy()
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

  it('@id:access-280-2 with a session the footer says «© year worKampo · Términos · Privacidad», with their links', async () => {
    renderApp({ path: '/companies', answer: pickerApi() })
    await createLink()

    const footer = screen.getByRole('contentinfo')

    expect(footer.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      `© ${YEAR} worKampo · Términos · Privacidad`,
    )
    const links = within(footer).getAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/legal/terms',
      '/legal/privacy',
    ])
    expect(screen.getByRole('main').contains(footer)).toBe(false)
  })
})
