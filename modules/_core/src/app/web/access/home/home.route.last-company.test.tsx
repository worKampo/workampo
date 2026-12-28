import { cleanup, configure, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { initI18n } from '../../_shared/i18n/i18n'
import { problem, renderApp } from '../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../_shared/testing/_shared/warm-app'

// The first visit downloads the lazy screen and its translations; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  localStorage.clear()
})

type Company = { name: string; slug: string; altKey: string }

const NORTHWIND = { name: 'Northwind Logistics', slug: 'northwind', altKey: 'NRT-1111' }
const SOL = { name: 'Sol Bakery', slug: 'sol-bakery', altKey: 'SLB-2222' }
const CLINICA = { name: 'Clínica Norte', slug: 'clinica-norte', altKey: 'CLN-3333' }

// Signed in as `id`, a member of `companies`; the ones of `closed` are listed but answer 403.
function api({
  id = 'u1',
  companies = [NORTHWIND, SOL],
  closed = [],
}: Partial<{ id: string; companies: Company[]; closed: Company[] }> = {}) {
  return (request: Request) => {
    const { pathname } = new URL(request.url)
    if (pathname === '/api/me') return Response.json({ id, email: 'ana@example.com', name: 'Ana' })
    if (pathname === '/api/companies')
      return Response.json({
        items: companies.map((company) => ({
          ...company,
          url: `${window.location.origin}/c/${company.slug}/`,
          role: 'owner',
        })),
        total: companies.length,
      })
    const slug = /^\/api\/t\/([^/]+)\/$/.exec(pathname)?.[1]
    const found = companies.find((company) => company.slug === slug)
    if (found && closed.includes(found))
      return problem({ status: 403, code: 'companies.no_access' })
    if (found) return Response.json({ ...found, role: 'owner', defaultLanguage: 'es' })

    return problem({ status: 404, code: 'companies.not_found' })
  }
}

// Opens the company at its address, as a direct link does, and leaves the page.
async function open(company: Company, answer = api()) {
  renderApp({ path: `/c/${company.slug}`, answer })
  await screen.findByText(`Bienvenido a ${company.name}`)
  cleanup()
}

async function expectPicker(router: ReturnType<typeof renderApp>['router']) {
  expect(await screen.findByRole('heading', { level: 1, name: 'Elige una empresa' })).toBeTruthy()
  expect(router.state.location.pathname).toBe('/companies')
}

describe('the start, /home, with several companies', () => {
  it('@id:companies-730-1 leads to the last company opened in this browser', async () => {
    await open(NORTHWIND)
    await open(SOL)

    const { router } = renderApp({ path: '/home', answer: api() })

    expect(await screen.findByText('Bienvenido a Sol Bakery')).toBeTruthy()
    expect(router.state.location.pathname).toMatch(/^\/c\/sol-bakery\/?$/)
  })

  it('@id:companies-730-1 changing company without leaving the app counts as opening it', async () => {
    const { router } = renderApp({ path: '/c/northwind', answer: api() })
    await screen.findByText('Bienvenido a Northwind Logistics')
    await router.navigate({ to: '/c/$slug', params: { slug: 'sol-bakery' } })
    await screen.findByText('Bienvenido a Sol Bakery')
    cleanup()

    renderApp({ path: '/home', answer: api() })

    expect(await screen.findByText('Bienvenido a Sol Bakery')).toBeTruthy()
  })

  it('keeps only the code of the company, neither its name nor its address', async () => {
    await open(SOL)

    const kept = Object.entries({ ...localStorage }).filter(([key]) => !key.includes(':menu:'))

    expect(kept).toEqual([['workampo:last-company:u1', 'SLB-2222']])
  })

  it('@id:companies-730-2 the first time it leads to the picker', async () => {
    const { router } = renderApp({ path: '/home', answer: api() })

    await expectPicker(router)
  })

  it('@id:companies-730-3 out of that company it leads to the picker, without it', async () => {
    await open(SOL)

    const { router } = renderApp({
      path: '/home',
      answer: api({ companies: [NORTHWIND, CLINICA] }),
    })

    await expectPicker(router)
    expect(screen.queryByText('Sol Bakery')).toBeNull()
  })

  it('@id:companies-730-3 a company still listed that no longer opens leads to the picker', async () => {
    await open(SOL)

    const { router } = renderApp({ path: '/home', answer: api({ closed: [SOL] }) })

    await expectPicker(router)
  })

  it('@id:companies-730-3 a company that closes while the app is open leads to the picker', async () => {
    const closed: Company[] = []
    const { router } = renderApp({ path: '/c/sol-bakery', answer: api({ closed }) })
    await screen.findByText('Bienvenido a Sol Bakery')
    closed.push(SOL)

    await router.navigate({ to: '/home' })

    await expectPicker(router)
  })

  it('@id:companies-730-5 another account in the same browser gets the picker', async () => {
    await open(SOL)

    const { router } = renderApp({ path: '/home', answer: api({ id: 'u2' }) })

    await expectPicker(router)
  })

  it('a browser that refuses storage gets the picker', async () => {
    const refuse = () => {
      throw new DOMException('The operation is insecure.', 'SecurityError')
    }
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse)
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse)
    await open(SOL)

    const { router } = renderApp({ path: '/home', answer: api() })

    await expectPicker(router)
  })

  it('/companies always opens the picker', async () => {
    await open(SOL)

    const { router } = renderApp({ path: '/companies', answer: api() })

    await expectPicker(router)
  })

  it('@id:access-730-1 /login with the way back to / leads to the last company, not to the landing', async () => {
    await open(SOL)

    renderApp({ path: '/login?returnTo=/', answer: api() })

    await waitFor(() => expect(screen.getByText('Bienvenido a Sol Bakery')).toBeTruthy())
  })
})
