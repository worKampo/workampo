// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
// jsdom keeps a __Host- cookie only on an https page; on http it drops it without a word.
import { act, cleanup, configure, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { initI18n } from '../../_shared/i18n/i18n'
import { renderApp } from '../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../_shared/testing/_shared/warm-app'
import {
  checkedOptions,
  held,
  LANGUAGE_COOKIE,
  languageGroup,
  optionOf,
  setCookie,
  signInApi,
} from './sign-in.route.test-support'

// The first visit downloads the lazy screen and its translations; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

// Texts load through the real loader, unless a test holds or fails a language's load.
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

// The logo's name is split in two weights («wor» + <b>Kampo</b>), so Testing Library's own-text match cannot find it.
const logoIn = (container: HTMLElement) =>
  within(container).getAllByText((_, el) => el?.textContent === 'worKampo')[0] as HTMLElement

// Catalan is the one language these tests have not loaded: es and en are each other's chain.
describe('choosing the language before signing in', () => {
  beforeEach(async () => {
    await initI18n(['en-US'])
  })

  afterEach(async () => {
    vi.restoreAllMocks()
    texts.gate = () => undefined
    setCookie(`${LANGUAGE_COOKIE}=; Secure; Path=/; Max-Age=0`)
    await initI18n(['es-ES'])
  })

  it('@id:access-280-1 the control is a radio group with each language in its own language, the active one checked', async () => {
    renderApp({ path: '/login', answer: signInApi })

    const group = await languageGroup()

    const radios = within(group).getAllByRole('radio')
    expect(
      radios.map((radio) => ({
        name: radio.getAttribute('aria-label'),
        lang: radio.getAttribute('lang'),
        text: radio.textContent,
      })),
    ).toEqual([
      { name: 'English', lang: 'en', text: 'EN' },
      { name: 'Español', lang: 'es', text: 'ES' },
      { name: 'Català', lang: 'ca', text: 'CA' },
    ])
    expect(checkedOptions()).toEqual(['English'])
    expect(screen.queryByRole('combobox')).toBeNull()
  })

  it('@id:access-94-1 choosing «Español» switches the page, keeps the email and the focus, and keeps the choice', async () => {
    renderApp({ path: '/login', answer: signInApi })
    const email = await screen.findByRole('textbox')
    await userEvent.type(email, 'ana@example.com')
    await languageGroup()
    // The tooltip's arrival replaces the buttons: wait for it, as a hand does before it reaches the option.
    await userEvent.hover(optionOf('Español'))
    await waitFor(() => expect(optionOf('Español').hasAttribute('data-state')).toBe(true), {
      timeout: 5000,
    })

    await userEvent.click(optionOf('Español'))

    expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('ana@example.com')
    expect(await languageGroup('Idioma')).toBeTruthy()
    expect(checkedOptions()).toEqual(['Español'])
    expect(document.activeElement).toBe(optionOf('Español'))
    expect(document.cookie).toContain(`${LANGUAGE_COOKIE}=es`)
    await waitFor(() => expect(document.title).toBe('Entrar · worKampo'))
  })

  it('@id:access-94-1 the tab is titled in the language of the page', async () => {
    renderApp({ path: '/login', answer: signInApi })

    await waitFor(() => expect(document.title).toBe('Sign in · worKampo'))
  })

  it('@id:access-94-1 while the texts load the chosen option is busy, the previous one stays checked and the page keeps its language', async () => {
    const load = held()
    texts.gate = (language) => (language === 'ca' ? load.promise : undefined)
    renderApp({ path: '/login', answer: signInApi })
    await languageGroup()

    await userEvent.click(optionOf('Català'))

    await waitFor(() => expect(optionOf('Català').getAttribute('aria-busy')).toBe('true'))
    expect(checkedOptions()).toEqual(['English'])
    expect(screen.getByRole('button', { name: 'Continue' })).toBeTruthy()
    expect(document.cookie).not.toContain(LANGUAGE_COOKIE)
    load.release()
    expect(await screen.findByRole('button', { name: 'Continua' })).toBeTruthy()
    await waitFor(() => expect(document.title).toBe('Entra · worKampo'))
    expect(checkedOptions()).toEqual(['Català'])
    expect(optionOf('Català').getAttribute('aria-busy')).not.toBe('true')
    expect(document.activeElement).toBe(optionOf('Català'))
    expect(document.documentElement.lang).toBe('ca')
  })

  it('@id:access-94-1 the arrow keys move and choose', async () => {
    renderApp({ path: '/login', answer: signInApi })
    await languageGroup()
    optionOf('English').focus()

    await userEvent.keyboard('{ArrowRight}')

    expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
    expect(checkedOptions()).toEqual(['Español'])
    expect(document.activeElement).toBe(optionOf('Español'))
    expect(document.cookie).toContain(`${LANGUAGE_COOKIE}=es`)
  })

  it('@id:access-94-1 of several quick changes with the arrows the last one wins', async () => {
    const catalan = held()
    texts.gate = (language) => (language === 'ca' ? catalan.promise : undefined)
    renderApp({ path: '/login', answer: signInApi })
    await languageGroup()
    optionOf('English').focus()

    // English → Català (held) → Español: the later choice does not wait for the earlier one.
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
    catalan.release()
    await catalan.promise

    // Once Catalan has loaded, a change that did not lose to the later one would show here.
    await waitFor(() => expect(document.cookie).toContain(`${LANGUAGE_COOKIE}=es`))
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeTruthy()
    expect(checkedOptions()).toEqual(['Español'])
  })

  it('@id:access-94-1 of several quick changes with the pointer the last one wins', async () => {
    const catalan = held()
    texts.gate = (language) => (language === 'ca' ? catalan.promise : undefined)
    renderApp({ path: '/login', answer: signInApi })
    await languageGroup()

    await userEvent.click(optionOf('Català'))
    await userEvent.click(optionOf('Español'))
    expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
    catalan.release()
    await catalan.promise

    await waitFor(() => expect(document.cookie).toContain(`${LANGUAGE_COOKIE}=es`))
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeTruthy()
    expect(checkedOptions()).toEqual(['Español'])
  })

  it('@id:access-94-1 going back to the checked option while another one loads cancels that load', async () => {
    const catalan = held()
    texts.gate = (language) => (language === 'ca' ? catalan.promise : undefined)
    renderApp({ path: '/login', answer: signInApi })
    await languageGroup()
    await userEvent.click(optionOf('Español'))
    expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
    optionOf('Español').focus()

    await userEvent.keyboard('{ArrowRight}')
    await waitFor(() => expect(optionOf('Català').getAttribute('aria-busy')).toBe('true'))
    await userEvent.click(optionOf('Español'))
    catalan.release()
    await catalan.promise

    await waitFor(() => expect(optionOf('Català').getAttribute('aria-busy')).not.toBe('true'))
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeTruthy()
    expect(checkedOptions()).toEqual(['Español'])
    expect(document.cookie).not.toContain(`${LANGUAGE_COOKIE}=ca`)
  })

  it('@id:access-280-1 the language control is in the top bar, after the logo and before the card', async () => {
    renderApp({ path: '/login', answer: signInApi })

    const group = await languageGroup()

    const banner = screen.getByRole('banner')
    expect(logoIn(banner)).toBeTruthy()
    expect(banner.contains(group)).toBe(true)
    expect(screen.getByRole('main').contains(group)).toBe(false)
    const logo = logoIn(banner)
    const heading = screen.getByRole('heading', { level: 1 })
    const follows = (a: Node, b: Node) =>
      a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING
    expect(follows(logo, group)).toBeTruthy()
    expect(follows(group, heading)).toBeTruthy()
    // The Card carries `data-slot="card"`: the control is outside it, before its task.
    const card = document.querySelector('[data-slot="card"]')
    expect(card?.contains(heading)).toBe(true)
    expect(card?.contains(group)).toBe(false)
    expect(screen.getByRole('main').getElementsByTagName('select')).toHaveLength(0)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  })

  it('@id:access-280-1 the initial focus stays on the first field, not on the language control', async () => {
    renderApp({ path: '/login', answer: signInApi })

    const field = await screen.findByRole('textbox')

    await waitFor(() => expect(document.activeElement).toBe(field))
  })

  it('@id:access-280-1 the checked option, in the bar, is the tab stop right before the first field', async () => {
    renderApp({ path: '/login', answer: signInApi })
    const email = await screen.findByRole('textbox')
    await languageGroup()
    await waitFor(() => expect(document.activeElement).toBe(email))

    await userEvent.tab({ shift: true })

    expect(document.activeElement).toBe(optionOf('English'))
    // Only the checked option is in the tab order; the arrows reach the others.
    expect(
      screen
        .getAllByRole('radio')
        .filter((radio) => radio.tabIndex === 0)
        .map((radio) => radio.getAttribute('aria-label')),
    ).toEqual(['English'])
    expect(optionOf('Español').tabIndex).toBe(-1)
    expect(optionOf('Català').tabIndex).toBe(-1)
  })

  it('@id:access-304-1 choosing «EN» on a Spanish /login keeps the email and switches to English', async () => {
    await initI18n(['es-ES'])
    renderApp({ path: '/login', answer: signInApi })
    await userEvent.type(await screen.findByRole('textbox'), 'ana@example.com')
    await languageGroup('Idioma')

    await userEvent.click(optionOf('English'))

    expect(await screen.findByRole('button', { name: 'Continue' })).toBeTruthy()
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('ana@example.com')
    expect(await languageGroup('Language')).toBeTruthy()
    expect(checkedOptions()).toEqual(['English'])
  })

  it('@id:access-304-1 each option shows a tooltip equal to its name in its own language', async () => {
    renderApp({ path: '/login', answer: signInApi })
    await languageGroup()

    for (const name of ['English', 'Español', 'Català'] as const) {
      // A real focus: the tooltip's arrival gives the focused option back its focus, which opens it.
      act(() => optionOf(name).focus())

      expect((await screen.findByRole('tooltip')).textContent).toBe(name)
      fireEvent.blur(optionOf(name))
      await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull())
    }
  })

  it('@id:access-94-1 a browser that refuses the cookie still switches for this visit, without an alert', async () => {
    vi.spyOn(document, 'cookie', 'set').mockImplementation(() => {
      throw new DOMException('The operation is insecure.', 'SecurityError')
    })
    renderApp({ path: '/login', answer: signInApi })
    await languageGroup()

    await userEvent.click(optionOf('Español'))

    expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
    expect(screen.queryByRole('alert', { hidden: true })).toBeNull()
  })

  it('@id:access-94-1 on the code screen choosing «Español» keeps the typed code', async () => {
    renderApp({ path: '/login', answer: signInApi })
    await userEvent.type(await screen.findByRole('textbox'), 'ana@example.com')
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await screen.findByRole('button', { name: 'Resend code' })
    await userEvent.type(screen.getByRole('textbox'), '4242')
    await languageGroup()

    await userEvent.click(optionOf('Español'))

    expect(await screen.findByRole('button', { name: 'Reenviar código' })).toBeTruthy()
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('4242')
    expect(checkedOptions()).toEqual(['Español'])
    expect(document.activeElement).toBe(optionOf('Español'))
    await waitFor(() => expect(document.title).toBe('Revisa tu email · worKampo'))
  })

  it('@id:access-94-5 with the browser in French «English» is the checked option', async () => {
    await initI18n(['fr-FR'])
    renderApp({ path: '/login', answer: signInApi })

    await languageGroup()

    expect(checkedOptions()).toEqual(['English'])
    expect(document.documentElement.lang).toBe('en')
  })

  it('@id:access-94-5 with the browser in Catalan «Català» is the checked option', async () => {
    await initI18n(['ca-ES'])
    renderApp({ path: '/login', answer: signInApi })

    await screen.findByRole('textbox')

    expect(checkedOptions()).toEqual(['Català'])
  })
})

// The footer of the screens before a session, in Spanish (ticket 280, round 6).
describe('the legal footer before signing in', () => {
  const YEAR = new Date().getFullYear()
  const LEGAL = `© ${YEAR} worKampo · Al continuar, aceptas los Términos y la Política de privacidad.`

  beforeEach(async () => {
    await initI18n(['es-ES'])
  })

  function expectLegalFooter() {
    const footer = screen.getByRole('contentinfo')
    expect(footer.textContent?.replace(/\s+/g, ' ').trim()).toBe(LEGAL)
    const links = within(footer).getAllByRole('link')
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Términos', '/legal/terms'],
      ['Política de privacidad', '/legal/privacy'],
    ])
    // Another tab: the email or the code typed here is not lost.
    for (const link of links) expect(link.getAttribute('target')).toBe('_blank')
    expect(screen.getByRole('main').contains(footer)).toBe(false)
  }

  it('@id:access-280-2 the sign-in screen ends with the notice that continuing accepts the terms', async () => {
    renderApp({ path: '/login', answer: signInApi })
    await screen.findByRole('textbox')

    expectLegalFooter()
  })

  it.each([
    { published: [], hrefs: [] },
    { published: ['privacy'], hrefs: ['/legal/privacy'] },
  ] as const)(
    '@id:public-site-672-4 with only $published published, the footer reads the same and links only to that',
    async ({ published, hrefs }) => {
      renderApp({ path: '/login', answer: signInApi, legalPublished: published })
      await screen.findByRole('textbox')

      const footer = screen.getByRole('contentinfo')
      expect(footer.textContent).toBe(LEGAL)
      const links = within(footer).queryAllByRole('link')
      expect(links.map((link) => link.getAttribute('href'))).toEqual(hrefs)
    },
  )

  it('@id:access-280-2 the code screen has the same footer and the language control in the bar', async () => {
    renderApp({ path: '/login', answer: signInApi })
    await userEvent.type(await screen.findByRole('textbox'), 'ana@example.com')
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    await screen.findByRole('button', { name: 'Reenviar código' })

    expectLegalFooter()
    expect(
      within(screen.getByRole('banner')).getByRole('radiogroup', { name: 'Idioma' }),
    ).toBeTruthy()
  })
})
