// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
// jsdom keeps a __Host- cookie only on an https page; on http it drops it without a word.
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { initI18n } from '../../_shared/i18n/i18n'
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
  shellApi,
} from './workspace.route.test-support'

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
