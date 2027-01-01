import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect } from 'vitest'
import { problem, renderApp } from '../../_shared/testing/_shared/render-app'

// Signed in as a member of `companies` only; any other slug answers like the API's identical 404.
export function workspaceApi(companies: Record<string, string>, asked: string[] = []) {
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

// The shell's API: me (with or without a name), the context of `northwind`, and a sign-out that
// answers with `signOut`. `context` overrides the context's answer; `id` is who is signed in and
// `company` the name of Northwind (a name a company chose, so it may be anything).
export function shellApi({
  id = 'u1',
  company = 'Northwind Logistics',
  name = 'Ana',
  signOut = () => new Response(null, { status: 204 }),
  context,
  asked = [],
}: Partial<{
  id: string
  company: string
  name: string | null
  signOut: () => Response | Promise<Response>
  context: () => Response | Promise<Response>
  asked: string[]
}> = {}) {
  const companies = workspaceApi({ northwind: company })
  return (request: Request) => {
    const { pathname } = new URL(request.url)
    asked.push(`${request.method} ${pathname}`)
    if (request.method === 'DELETE') return signOut()
    if (pathname === '/api/me')
      return Response.json({ id, email: 'ana@example.com', ...(name ? { name } : {}) })
    if (pathname === '/api/t/northwind/' && context) return context()

    return companies(request)
  }
}

export const HOME = 'Hola, Ana'
// The key of the menu's memory in the browser for Ana in Northwind (ticket #446).
export const MENU_KEY = 'workampo:menu:app:northwind:u1'
export const OLD_SIDEBAR_KEY = 'workampo:sidebar'
export const NORTHWIND = {
  name: 'Northwind Logistics',
  slug: 'northwind',
  role: 'owner',
  country: 'ES',
  timeZone: 'Europe/Madrid',
}

export async function openHome(answer = shellApi()) {
  const rendered = renderApp({ path: '/c/northwind', answer })
  await screen.findByText(/^Hola/, { selector: 'h1' })
  return rendered
}

// The sidebar's account button: the only one, as the side menu renders it only while open.
export async function openAccountMenu(name: RegExp) {
  const [account] = await screen.findAllByRole('button', { name })
  if (!account) throw new Error(`no account button named ${name}`)
  account.focus()
  await userEvent.keyboard('{Enter}')
  return { account, menu: await screen.findByRole('menu') }
}

export const LANGUAGE_COOKIE = '__Host-lang'

// Tests plant and clear the cookie by hand, as the login page or an old visit would have left it.
export function setCookie(text: string) {
  // biome-ignore lint/suspicious/noDocumentCookie: the test writes the raw cookie on purpose.
  document.cookie = text
}

// Ana in Northwind Logistics, with `language` saved and the company's `defaultLanguage`; PATCH
// /api/me answers `patch`, and the bodies it gets are kept in `sent`.
export function languageApi({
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
    if (pathname === '/api/companies') return companiesAnswer([NORTHWIND])

    return problem({ status: 404, code: 'companies.not_found' })
  }
}

// My companies as the API lists them; `role` is null when I only have accesses below the company.
export const companiesAnswer = (mine: { name: string; slug: string; role: string | null }[]) =>
  Response.json({
    items: mine.map((one) => ({ ...one, url: `${window.location.origin}/c/${one.slug}/` })),
    total: mine.length,
  })

export const ANA = { id: 'u1', email: 'ana@example.com', name: 'Ana' }

// E2 of #279: the notice is the shared toast, outside the menu, which stays open.
export async function expectLanguageToast(menu: HTMLElement) {
  const toast = await screen.findByRole('alert', { hidden: true })
  expect(toast.textContent).toContain('No se pudo cambiar el idioma')
  expect(menu.contains(toast)).toBe(false)
  expect(within(menu).queryByRole('alert')).toBeNull()
  expect(screen.getByRole('menu')).toBeTruthy()

  return toast
}

export function expectSpanishUnchanged(menu: HTMLElement) {
  expect(screen.getByText(HOME)).toBeTruthy()
  expect(
    within(menu).getByRole('menuitemradio', { name: 'Español' }).getAttribute('aria-checked'),
  ).toBe('true')
  expect(document.documentElement.lang).toBe('es')
}
