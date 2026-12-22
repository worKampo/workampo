import { screen, within } from '@testing-library/react'
import { expect } from 'vitest'
import { problem } from '../../_shared/testing/_shared/render-app'

// The API as the fake identity provider answers it locally; only the routes these tests use.
export async function signInApi(request: Request) {
  const { pathname } = new URL(request.url)
  if (pathname === '/api/sign-in-codes') return new Response(null, { status: 202 })
  if (pathname === '/api/me') return problem({ status: 401, code: 'access.unauthenticated' })

  const { code } = await request.json<{ code: string }>()
  if (code === '424242')
    return Response.json({ user: { id: 'u1', email: 'ana@example.com' } }, { status: 201 })

  return problem({ status: 400, code: 'access.invalid_code' })
}

export type Item = { name: string; slug: string; url: string }
const company = (name: string, slug: string): Item => ({
  name,
  slug,
  url: `${window.location.origin}/c/${slug}/`,
})
export const NORTHWIND = company('Northwind', 'northwind')
export const SOL_BAKERY = company('Sol Bakery', 'sol-bakery')

// Like signInApi, but the session exists once the right code is sent, and it holds `companies`.
export function accountApi(companies: Item[] = []) {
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

// Already signed in: /api/me answers the person from the start.
export function signedInApi(companies: Item[]) {
  const api = accountApi(companies)
  return async (request: Request) =>
    new URL(request.url).pathname === '/api/me'
      ? Response.json({ id: 'u1', email: 'ana@example.com', name: 'Ana' })
      : api(request)
}

export const LANGUAGE_COOKIE = '__Host-lang'

// Tests plant and clear the cookie by hand, as another tab or an old visit would have left it.
export function setCookie(text: string) {
  // biome-ignore lint/suspicious/noDocumentCookie: the test writes the raw cookie on purpose.
  document.cookie = text
}

export function held() {
  let release = () => {}
  const promise = new Promise<void>((resolve) => {
    release = resolve
  })

  return { promise, release }
}
// The sign-in language is the radio group of the top bar (#304); each option is named in its own language.
// It is looked up once the first field is there, so a missing group fails at once, not after a wait.
export async function languageGroup(name: 'Language' | 'Idioma' = 'Language') {
  await screen.findByRole('textbox')

  return screen.getByRole('radiogroup', { name })
}

export type LanguageName = 'English' | 'Español' | 'Català'
export const optionOf = (name: LanguageName) => screen.getByRole('radio', { name })
export const checkedOptions = () =>
  screen
    .getAllByRole('radio')
    .filter((radio) => radio.getAttribute('aria-checked') === 'true')
    .map((radio) => radio.getAttribute('aria-label'))

// The failure notice is the toast (#304): outside the card, with «Reintentar», and no banner in the card.
export async function expectLanguageToast() {
  const toast = await screen.findByRole('alert', { hidden: true })
  expect(toast.textContent).toContain('No se pudo cambiar el idioma')
  const card = document.querySelector('[data-slot="card"]')
  expect(card?.contains(toast)).toBe(false)
  expect(card?.querySelector('[role="alert"]')).toBeNull()
  expect(within(toast).getByRole('button', { name: 'Reintentar', hidden: true })).toBeTruthy()

  return toast
}
