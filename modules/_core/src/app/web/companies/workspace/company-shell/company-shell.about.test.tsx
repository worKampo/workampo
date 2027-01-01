// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
// jsdom keeps a __Host- cookie only on an https page; on http it drops it without a word.
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { initI18n } from '../../../_shared/i18n/i18n'
import { renderApp } from '../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../_shared/testing/_shared/warm-app'
import { coreMenu } from '../../../menu'
import { HOME, openAccountMenu, shellApi } from '../workspace.route.test-support'

// The first visit downloads the lazy screen and its translations; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

describe('«Sobre worKampo»', () => {
  const VERSION = '3fa9c1e07b2d'
  const BUILD_DATE = '2026-12-04T09:30:00Z'

  async function openAboutMenu(
    options: {
      buildDate?: string
      newsPublished?: boolean
      legalPublished?: readonly ('privacy' | 'terms')[]
    } = { buildDate: BUILD_DATE },
  ) {
    renderApp({ path: '/c/northwind', answer: shellApi(), version: VERSION, ...options })
    await screen.findByText(HOME)
    const [about] = await screen.findAllByRole('button', { name: 'Sobre worKampo' })
    if (!about) throw new Error('no «Sobre worKampo» button')
    about.focus()
    await userEvent.keyboard('{Enter}')
    return screen.findByRole('menu')
  }

  afterEach(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined })
  })

  it('@id:companies-266-1 @id:companies-830-5 the platform menu ends with the product and its short version, away from the account menu', async () => {
    const menu = await openAboutMenu()

    const line = within(menu).getByRole('menuitem', { name: 'worKampo 4 dic 2026 · 3fa9c1e' })
    expect(line.querySelector('svg')).toBeTruthy()
    expect(within(menu).getAllByRole('menuitem').at(-1)).toBe(line)
    const { menu: account } = await openAccountMenu(/Ana/)
    expect(within(account).queryByText(/3fa9c1e|Novedades/)).toBeNull()
  })

  it('@id:companies-266-2 @id:companies-830-5 copies the whole version and says so', async () => {
    const writeText = vi.fn(async () => {})
    const menu = await openAboutMenu()
    // setup() installs its own clipboard; the stub goes after it.
    const user = userEvent.setup()
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })

    await user.click(within(menu).getByRole('menuitem', { name: /^worKampo/ }))

    expect(writeText).toHaveBeenCalledWith(VERSION)
    // The result is a toast of the app, outside the closed menu.
    expect((await screen.findByText('Versión copiada')).closest('[role="status"]')).toBeTruthy()
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  })

  it('@id:companies-266-4 says so when the browser refuses to copy and leaves the version to select', async () => {
    const menu = await openAboutMenu()
    const user = userEvent.setup()
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined })

    await user.click(within(menu).getByRole('menuitem', { name: /^worKampo/ }))

    // jsdom keeps the popover closed (hidden): no popover API.
    expect((await screen.findByRole('alert', { hidden: true })).textContent).toContain(
      'No se ha podido copiar. Selecciona la versión y cópiala.',
    )
    // The menu stays open, with the version as plain text to select.
    expect(within(menu).getByText(VERSION, { exact: true }).getAttribute('role')).toBeNull()
  })

  it('@id:companies-266-3 «Novedades» opens the public changelog in another tab', async () => {
    const menu = await openAboutMenu()

    const link = within(menu).getByRole('menuitem', { name: 'Novedades' })
    // With no language: the Worker answers in the account's.
    expect(link.getAttribute('href')).toBe('/docs/changelog')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toContain('noopener')
  })

  it('@id:public-site-439-4 while the web has no changelog, «Novedades» links to nothing and says it is coming', async () => {
    const menu = await openAboutMenu({ newsPublished: false })

    const item = within(menu).getByRole('menuitem', { name: /Novedades/ })
    expect(item.getAttribute('href')).toBeNull()
    expect(item.getAttribute('aria-disabled')).toBe('true')
    expect(item.textContent).toContain('Próximamente')
  })

  // Ticket #446: «Sobre worKampo» is the ⓘ of the top row, and its menu opens downwards.
  it('@id:companies-266-1 the ⓘ is in the top row of the menu before the list, not in the foot, and its menu opens downwards', async () => {
    const probe = { module: 'probe', Items: () => <a href="/c/northwind/probe">Probe</a> }
    renderApp({
      path: '/c/northwind',
      answer: shellApi(),
      version: VERSION,
      buildDate: BUILD_DATE,
      menu: [coreMenu, probe],
    })
    await screen.findByText(HOME)
    const [nav] = screen.getAllByRole('navigation')
    const menu = within(nav as HTMLElement)
    const about = menu.getByRole('button', { name: 'Sobre worKampo' })

    expect(about.compareDocumentPosition(menu.getByRole('link', { name: 'Probe' }))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
    about.focus()
    await userEvent.keyboard('{Enter}')
    expect((await screen.findByRole('menu')).getAttribute('data-side')).toBe('bottom')
  })

  it('@id:companies-266-1 Ayuda has the «?» of the help of the page and Novedades a megaphone; ✦ is left for the AI', async () => {
    const menu = await openAboutMenu()
    const SPARK = 'M12 3l1.8 5.2'
    const BOOK = 'M4 5a2 2 0 0 1 2-2h13'
    const icon = (name: RegExp) =>
      within(menu).getByRole('menuitem', { name }).querySelector('svg')?.innerHTML ?? ''

    expect(icon(/Ayuda/)).toContain('<circle')
    expect(icon(/Ayuda/)).not.toContain(BOOK)
    expect(icon(/Novedades/)).not.toContain(SPARK)
    expect(icon(/Novedades/).length).toBeGreaterThan(0)
    expect(menu.innerHTML).not.toContain(SPARK)
  })

  it('«Ayuda» opens the help in another tab', async () => {
    const menu = await openAboutMenu()

    const link = within(menu).getByRole('menuitem', { name: 'Ayuda' })
    expect(link.getAttribute('href')).toBe('/docs')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toContain('noopener')
  })

  it('marks what does not exist yet as disabled', async () => {
    const menu = await openAboutMenu()

    const item = within(menu).getByRole('menuitem', { name: /Informar de un problema/ })
    expect(item.getAttribute('aria-disabled')).toBe('true')
    expect(item.textContent).toContain('Próximamente')
  })

  it('@id:public-site-672-4 each legal text opens in another tab once published, and until then says it is coming', async () => {
    const menu = await openAboutMenu({ legalPublished: ['privacy'] })

    const privacy = within(menu).getByRole('menuitem', { name: 'Privacidad' })
    // With no language: the Worker answers in the account's.
    expect(privacy.getAttribute('href')).toBe('/legal/privacy')
    expect(privacy.getAttribute('target')).toBe('_blank')
    const terms = within(menu).getByRole('menuitem', { name: /Términos/ })
    expect(terms.getAttribute('href')).toBeNull()
    expect(terms.getAttribute('aria-disabled')).toBe('true')
    expect(terms.textContent).toContain('Próximamente')
  })

  it('shows no version line when the build has no date', async () => {
    const menu = await openAboutMenu({})

    expect(within(menu).queryByRole('menuitem', { name: /^worKampo/ })).toBeNull()
    expect(within(menu).getByRole('menuitem', { name: 'Novedades' })).toBeTruthy()
  })
})
