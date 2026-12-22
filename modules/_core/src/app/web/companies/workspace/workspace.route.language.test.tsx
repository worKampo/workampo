// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
// jsdom keeps a __Host- cookie only on an https page; on http it drops it without a word.
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { initI18n } from '../../_shared/i18n/i18n'
import { renderApp } from '../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../_shared/testing/_shared/warm-app'
import {
  ANA,
  expectLanguageToast,
  expectSpanishUnchanged,
  HOME,
  LANGUAGE_COOKIE,
  languageApi,
  openAccountMenu,
  openHome,
  setCookie,
} from './workspace.route.test-support'

// The first visit downloads the lazy screen and its translations; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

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

function held<T>() {
  let release: (value: T) => void = () => {}
  const promise = new Promise<T>((resolve) => {
    release = resolve
  })

  return { promise, release }
}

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
