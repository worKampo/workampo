import { act, cleanup, configure, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../i18n/i18n'
import {
  memoryStorage,
  problem,
  recordingLocation,
  renderApp,
  servedVersion,
} from '../testing/_shared/render-app'
import { warmAppBeforeAll } from '../testing/_shared/warm-app'

// Ticket #778: a tab left open with one account when another tab signs in with a different one.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

type Account = { id: string; email: string; name: string; companies: Record<string, string> }
const ANA = {
  id: 'u1',
  email: 'ana@example.com',
  name: 'Ana',
  companies: { northwind: 'Northwind' },
}
const LUIS = { id: 'u2', email: 'luis@example.com', name: 'Luis', companies: { sol: 'Sol Bakery' } }

// The API as the browser's cookie leaves it: `session.account` is who is signed in, in every tab.
function sharedSession(account: Account | null) {
  const session = { account }
  const answer = (request: Request) => {
    const { pathname } = new URL(request.url)
    if (!session.account) return problem({ status: 401, code: 'access.unauthenticated' })
    const { companies, ...me } = session.account
    if (pathname === '/api/me') return Response.json({ ...me, language: 'es' })
    if (pathname === '/api/companies') {
      const items = Object.entries(companies).map(([slug, name]) => ({
        name,
        slug,
        altKey: slug,
        url: `${window.location.origin}/c/${slug}/`,
      }))

      return Response.json({ items, total: items.length })
    }
    const slug = /^\/api\/t\/([^/]+)\/$/.exec(pathname)?.[1] ?? ''
    if (companies[slug])
      return Response.json({ name: companies[slug], slug, altKey: slug, role: 'owner' })

    return problem({ status: 404, code: 'companies.not_found' })
  }

  return { session, answer }
}

const returnByFocus = () => act(() => void window.dispatchEvent(new Event('focus')))
const returnByTab = () =>
  act(() => void document.dispatchEvent(new Event('visibilitychange', { bubbles: true })))
const notice = () => screen.queryByText(/Ahora estás con otra cuenta/)
const companyName = () => screen.findByLabelText<HTMLInputElement>('Nombre de la empresa')

describe('a tab of another account', () => {
  it.each([
    { how: 'a click on the window', comeBack: returnByFocus },
    { how: 'a change of tab', comeBack: returnByTab },
  ])(
    '@id:access-778-3 with $how it leaves the previous account and says which one it is',
    async ({ comeBack }) => {
      const { session, answer } = sharedSession(ANA)
      const { router } = renderApp({ path: '/c/northwind', answer })
      await screen.findByText('Bienvenido a Northwind')
      session.account = LUIS

      comeBack()

      expect(await screen.findByText('Bienvenido a Sol Bakery')).toBeTruthy()
      expect(router.state.location.pathname).toMatch(/^\/c\/sol\/?$/)
      expect(await screen.findByText('Ahora estás con otra cuenta: luis@example.com')).toBeTruthy()
      expect(document.body.textContent).not.toContain('Northwind')
      expect(document.body.textContent).not.toContain('ana@example.com')
    },
  )

  it('@id:access-778-3 with a third account before the second has landed, the notice names the last', async () => {
    const { session, answer } = sharedSession(ANA)
    let release = () => {}
    const held = new Promise<void>((resolve) => {
      release = resolve
    })
    let isLuisLanding = false
    const slow = async (request: Request) => {
      const response = answer(request)
      if (session.account === LUIS && new URL(request.url).pathname === '/api/companies') {
        isLuisLanding = true
        await held
      }

      return response
    }
    renderApp({ path: '/c/northwind', answer: slow })
    await screen.findByText('Bienvenido a Northwind')
    session.account = LUIS
    returnByFocus()
    await waitFor(() => expect(isLuisLanding).toBe(true))

    session.account = { id: 'u3', email: 'eva@example.com', name: 'Eva', companies: { mar: 'Mar' } }
    returnByFocus()
    expect(await screen.findByText('Bienvenido a Mar')).toBeTruthy()
    release()
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)))

    expect(screen.getByText('Ahora estás con otra cuenta: eva@example.com')).toBeTruthy()
    expect(screen.queryByText('Ahora estás con otra cuenta: luis@example.com')).toBeNull()
  })

  it('@id:access-778-3 with a new version, the page loaded in its place gives the notice, once', async () => {
    const { session, answer } = sharedSession(ANA)
    const storage = memoryStorage()
    const { location, assigned } = recordingLocation()
    const served = servedVersion(answer, () => ({ 'X-App-Version': '9f8e7d6c5b4a' }))
    renderApp({ path: '/c/northwind', answer: served, version: 'a1b2c3d4e5f6', storage, location })
    await screen.findByText('Bienvenido a Northwind')
    session.account = LUIS

    returnByFocus()
    await waitFor(() => expect(assigned.map((url) => new URL(url).pathname)).toEqual(['/home']))
    cleanup()

    const updated = { path: '/home', answer: served, version: '9f8e7d6c5b4a', storage }
    renderApp(updated)
    expect(await screen.findByText('Ahora estás con otra cuenta: luis@example.com')).toBeTruthy()
    expect(await screen.findByText('Bienvenido a Sol Bakery')).toBeTruthy()
    cleanup()

    renderApp(updated)
    await screen.findByText('Bienvenido a Sol Bakery')
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)))
    expect(notice()).toBeNull()
  })

  it('@id:access-778-3 what was half written goes, also on a page where the other account lands', async () => {
    const { session, answer } = sharedSession({ ...ANA, companies: {} })
    renderApp({ path: '/companies/new', answer })
    await userEvent.type(await companyName(), 'La de Ana')
    session.account = { ...LUIS, companies: {} }

    returnByFocus()

    await waitFor(() => expect(notice()).toBeTruthy())
    expect((await companyName()).value).toBe('')
  })

  it('@id:access-778-4 the same account keeps what was half written, with no notice', async () => {
    const { answer } = sharedSession({ ...ANA, companies: {} })
    renderApp({ path: '/companies/new', answer })
    const field = await companyName()
    await userEvent.type(field, 'La de Ana')

    returnByFocus()
    returnByTab()
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)))

    expect(await companyName()).toBe(field)
    expect(field.value).toBe('La de Ana')
    expect(notice()).toBeNull()
  })

  it('with no session what was half written stays, with no notice, as before', async () => {
    const { session, answer } = sharedSession({ ...ANA, companies: {} })
    renderApp({ path: '/companies/new', answer })
    const field = await companyName()
    await userEvent.type(field, 'La de Ana')
    session.account = null

    returnByFocus()
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)))

    expect(field.isConnected).toBe(true)
    expect(field.value).toBe('La de Ana')
    expect(notice()).toBeNull()
  })

  it('on the sign-in, what is being typed stays though another tab has signed in', async () => {
    const { session, answer } = sharedSession(null)
    renderApp({ path: '/login', answer })
    const field = await screen.findByRole<HTMLInputElement>('textbox')
    await userEvent.type(field, 'ana@example.com')
    session.account = LUIS

    returnByFocus()
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)))

    expect(field.isConnected).toBe(true)
    expect(field.value).toBe('ana@example.com')
  })
})
