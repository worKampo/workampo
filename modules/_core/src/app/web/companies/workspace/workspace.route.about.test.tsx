// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
// jsdom keeps a __Host- cookie only on an https page; on http it drops it without a word.
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { initI18n } from '../../_shared/i18n/i18n'
import { renderApp } from '../../_shared/testing/render-app'
import { HOME, openAccountMenu, shellApi } from './workspace.route.test-support'

// The first visit downloads the lazy screen and its translations; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

afterEach(cleanup)

describe('«Sobre worKampo»', () => {
  const VERSION = '3fa9c1e07b2d'
  const BUILD_DATE = '2026-12-04T09:30:00Z'

  async function openAboutMenu(options: { buildDate?: string } = { buildDate: BUILD_DATE }) {
    renderApp({
      path: '/c/northwind',
      answer: shellApi(),
      version: VERSION,
      ...(options.buildDate && { buildDate: options.buildDate }),
    })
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

  it('@id:companies-266-1 the platform menu shows the version of the web, away from the account menu', async () => {
    const menu = await openAboutMenu()

    const line = within(menu).getByRole('menuitem', { name: /Versión del/ })
    expect(line.textContent).toContain('Versión del 4 dic 2026 · 3fa9c1e07b2d')
    const { menu: account } = await openAccountMenu(/Ana/)
    expect(within(account).queryByText(/Versión del|Novedades/)).toBeNull()
  })

  it('@id:companies-266-2 copies the whole version and says so', async () => {
    const writeText = vi.fn(async () => {})
    const menu = await openAboutMenu()
    // setup() installs its own clipboard; the stub goes after it.
    const user = userEvent.setup()
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })

    await user.click(within(menu).getByRole('menuitem', { name: /Versión del/ }))

    expect(writeText).toHaveBeenCalledWith(VERSION)
    // The result is a toast of the app, outside the closed menu.
    expect((await screen.findByText('Versión copiada')).closest('[role="status"]')).toBeTruthy()
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  })

  it('@id:companies-266-4 says so when the browser refuses to copy and leaves the version to select', async () => {
    const menu = await openAboutMenu()
    const user = userEvent.setup()
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined })

    await user.click(within(menu).getByRole('menuitem', { name: /Versión del/ }))

    // jsdom keeps the popover closed (hidden): no popover API.
    expect((await screen.findByRole('alert', { hidden: true })).textContent).toContain(
      'No se ha podido copiar',
    )
    // The menu stays open, with the version as plain text to select.
    expect(within(menu).getByText(VERSION, { exact: true }).getAttribute('role')).toBeNull()
  })

  it('@id:companies-266-3 «Novedades» opens the public changelog in another tab', async () => {
    const menu = await openAboutMenu()

    const link = within(menu).getByRole('menuitem', { name: 'Novedades' })
    expect(link.getAttribute('href')).toBe('/es/docs/changelog')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toContain('noopener')
  })

  it('marks what does not exist yet as disabled', async () => {
    const menu = await openAboutMenu()

    for (const name of [/Ayuda/, /Informar de un problema/, /Privacidad/, /Términos/]) {
      const item = within(menu).getByRole('menuitem', { name })
      expect(item.getAttribute('aria-disabled')).toBe('true')
      expect(item.textContent).toContain('Próximamente')
    }
  })

  it('shows no version line when the build has no date', async () => {
    const menu = await openAboutMenu({})

    expect(within(menu).queryByText(/Versión del/)).toBeNull()
    expect(within(menu).getByRole('menuitem', { name: 'Novedades' })).toBeTruthy()
  })
})
