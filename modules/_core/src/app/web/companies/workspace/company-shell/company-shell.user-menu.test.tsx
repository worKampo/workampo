// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
// jsdom keeps a __Host- cookie only on an https page; on http it drops it without a word.
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { initI18n } from '../../../_shared/i18n/i18n'
import { renderApp } from '../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../_shared/testing/_shared/warm-app'
import {
  ANA,
  expectLanguageToast,
  expectSpanishUnchanged,
  HOME,
  LANGUAGE_COOKIE,
  languageApi,
  NORTHWIND,
  openAccountMenu,
  openHome,
  setCookie,
  shellApi,
} from '../workspace.route.test-support'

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

  it('@id:companies-92-5 shows the header, «Mi cuenta», language, theme and «Cerrar sesión», in that order', async () => {
    stubSystem()
    await openHome(shellApi({ name: 'Ana Pérez' }))

    const { menu } = await openAccountMenu(/Ana Pérez/)

    const header = within(menu).getByText('Ana Pérez')
    expect(header.getAttribute('dir')).toBe('auto')
    expect(within(menu).getByText('ana@example.com').getAttribute('dir')).toBe('auto')
    expect(within(menu).queryByRole('menuitem', { name: /Ana Pérez/ })).toBeNull()
    const account = within(menu).getByRole('menuitem', { name: /Mi cuenta/ })
    expect(account.textContent).toBe('Mi cuenta')
    expect(account.getAttribute('href')).toBe('/c/northwind/account')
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

  it.each([
    { how: 'a click', choose: (item: HTMLElement) => userEvent.click(item) },
    {
      how: 'Enter',
      choose: (item: HTMLElement) => {
        item.focus()
        return userEvent.keyboard('{Enter}')
      },
    },
  ])(
    '@id:access-325-1 «Mi cuenta» opens my account with $how, and the menu closes',
    async ({ choose }) => {
      stubSystem()
      const { router } = await openHome(languageApi())
      const { menu } = await openAccountMenu(/Ana/)

      await choose(within(menu).getByRole('menuitem', { name: 'Mi cuenta' }))

      expect(await screen.findByRole('heading', { level: 1, name: 'Mi cuenta' })).toBeTruthy()
      expect(router.state.location.pathname).toBe('/c/northwind/account')
      expect(screen.queryByRole('menu')).toBeNull()
    },
  )

  it('@id:access-325-1 on a phone «Mi cuenta» closes the side menu too', async () => {
    stubSystem()
    await openHome(languageApi())
    await userEvent.click(screen.getByRole('button', { name: 'Abrir menú' }))
    const side = await screen.findByRole('dialog', { name: 'Menú' })
    await userEvent.click(within(side).getByRole('button', { name: /Ana/ }))

    await userEvent.click(await screen.findByRole('menuitem', { name: 'Mi cuenta' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Mi cuenta' })).toBeTruthy()
    expect(screen.queryByRole('dialog', { name: 'Menú' })).toBeNull()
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

// Ticket #447: my role leaves the side menu and goes, among other places, to the account menu: under the
// email, one more quiet line «<role> en <company>». It is the role of the company I am in.
describe('my role in the account menu', () => {
  it('under the email the header says «Propietario en Northwind Logistics»', async () => {
    await openHome(shellApi({ name: 'Ana Pérez' }))

    const { menu } = await openAccountMenu(/Ana Pérez/)

    const line = within(menu).getByText('Propietario en Northwind Logistics')
    const email = within(menu).getByText('ana@example.com')
    expect(email.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(line.getAttribute('dir')).toBe('auto')
    expect(within(menu).queryByRole('menuitem', { name: /Propietario/ })).toBeNull()
  })

  it('the line follows my role in this company', async () => {
    await openHome(
      shellApi({
        context: () => Response.json({ ...NORTHWIND, role: 'admin', defaultLanguage: 'es' }),
      }),
    )

    const { menu } = await openAccountMenu(/Ana/)

    expect(within(menu).getByText('Administrador en Northwind Logistics')).toBeTruthy()
    expect(within(menu).queryByText(/Propietario/)).toBeNull()
  })

  it('an account without a name shows the email once and the role line under it', async () => {
    await openHome(shellApi({ name: null }))

    const { menu } = await openAccountMenu(/ana@example\.com/)

    expect(within(menu).getAllByText('ana@example.com')).toHaveLength(1)
    expect(within(menu).getByText('Propietario en Northwind Logistics')).toBeTruthy()
  })

  it('a company name with markup and right-to-left text is text in the role line', async () => {
    const company = '<img src=x onerror=alert(1)> شركة الشمال'
    renderApp({ path: '/c/northwind', answer: shellApi({ company }) })

    const { menu } = await openAccountMenu(/Ana/)

    const line = within(menu).getByText(`Propietario en ${company}`)
    expect(line.getAttribute('dir')).toBe('auto')
    expect(document.querySelector('img[src="x"]')).toBeNull()
  })
})
