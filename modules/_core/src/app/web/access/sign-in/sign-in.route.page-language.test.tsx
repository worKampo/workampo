// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
// jsdom keeps a __Host- cookie only on an https page; on http it drops it without a word.
import type { HistoryState } from '@tanstack/react-router'
import { cleanup, configure, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { initI18n } from '../../_shared/i18n/i18n'
import { keepInvitation } from '../../_shared/invitation-way-back'
import { memoryStorage, problem, renderApp } from '../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../_shared/testing/_shared/warm-app'
import {
  LANGUAGE_COOKIE,
  languageGroup,
  optionOf,
  setCookie,
  signInApi,
} from './sign-in.route.test-support'

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['en-US'])
})

warmAppBeforeAll()

// The API of someone with a session, no company and `language` in the account; what is saved is kept in `saved`.
function memberApi(language: string | null, saved: unknown[] = []) {
  return async (request: Request) => {
    const { pathname } = new URL(request.url)
    if (pathname === '/api/me') {
      if (request.method === 'PATCH') saved.push(await request.json())

      return Response.json({ id: 'u1', email: 'ana@example.com', name: 'Ana', language })
    }
    if (pathname === '/api/companies') return Response.json({ items: [], total: 0 })

    return problem({ status: 404, code: 'companies.not_found' })
  }
}

// The browser asks for English, so Spanish can only come from the page.
describe('the language of the page that leads to the sign-in', () => {
  beforeEach(async () => {
    await initI18n(['en-US'])
  })

  afterEach(() => {
    cleanup()
    setCookie(`${LANGUAGE_COOKIE}=; Secure; Path=/; Max-Age=0`)
  })

  const inSpanish = () => screen.findByRole('button', { name: 'Continuar' })
  const inEnglish = () => screen.findByRole('button', { name: 'Continue' })

  it('@id:access-778-1 opens the sign-in in it, and it is not kept as a choice', async () => {
    renderApp({ path: '/login?lang=es', answer: signInApi })

    expect(await inSpanish()).toBeTruthy()
    expect(document.documentElement.lang).toBe('es')
    expect(document.cookie).not.toContain(LANGUAGE_COOKIE)
  })

  it('@id:access-778-2 loses to the language already chosen', async () => {
    setCookie(`${LANGUAGE_COOKIE}=ca; Secure; Path=/`)
    renderApp({ path: '/login?lang=es', answer: signInApi })

    expect(await screen.findByRole('button', { name: 'Continua' })).toBeTruthy()
  })

  it('@id:access-778-2 loses to the one chosen on the sign-in itself', async () => {
    const storage = memoryStorage()
    renderApp({ path: '/login?lang=es', answer: signInApi, storage })
    await languageGroup('Idioma')
    await userEvent.click(optionOf('English'))
    expect(await inEnglish()).toBeTruthy()
    cleanup()

    renderApp({ path: '/login?lang=es', answer: signInApi, storage })

    expect(await inEnglish()).toBeTruthy()
  })

  it.each(['fr', 'ES', 'español', ''])('ignores «%s», which is not one of ours', async (lang) => {
    renderApp({ path: `/login?lang=${encodeURIComponent(lang)}`, answer: signInApi })

    expect(await inEnglish()).toBeTruthy()
  })

  it('goes on when Google comes back with an error, without it in the address', async () => {
    const storage = memoryStorage()
    renderApp({ path: '/login?lang=es', answer: signInApi, storage })
    await inSpanish()
    cleanup()
    await initI18n(['en-US'])

    renderApp({ path: '/login?error=access.google_failed', answer: signInApi, storage })

    expect(await inSpanish()).toBeTruthy()
  })

  it('goes on when the code screen is reloaded, but not on the way to an invitation', async () => {
    const storage = memoryStorage()
    renderApp({ path: '/login?lang=es', answer: signInApi, storage })
    await inSpanish()
    const reload = async (state: HistoryState) => {
      cleanup()
      await initI18n(['en-US'])
      renderApp({ path: '/login/code', state, answer: signInApi, storage })
    }

    await reload({ signInEmail: 'ana@example.com' })
    expect(await screen.findByRole('button', { name: 'Reenviar código' })).toBeTruthy()

    await reload({ signInEmail: 'ana@example.com', signInReturnTo: '/invite/a-link' })
    expect(await screen.findByText('ana@example.com')).toBeTruthy()
    expect(document.documentElement.lang).toBe('en')
  })

  it('goes on inside while neither the account nor a company says its own, and is not saved', async () => {
    const saved: unknown[] = []
    renderApp({ path: '/login?lang=es', answer: memberApi(null, saved) })

    expect(await screen.findByLabelText('Nombre de la empresa')).toBeTruthy()
    expect(saved).toEqual([])
  })

  it('ends when the account says its own, also after signing out', async () => {
    const storage = memoryStorage()
    renderApp({ path: '/login?lang=es', answer: memberApi('ca'), storage })
    await waitFor(() => expect(document.documentElement.lang).toBe('ca'))
    cleanup()

    renderApp({ path: '/login', answer: signInApi, storage })

    expect(await inEnglish()).toBeTruthy()
  })

  it('ends when the account menu saves another one, though no page is opened before signing out', async () => {
    const storage = memoryStorage()
    let account: { language: string | null } | null = { language: null }
    const answer = async (request: Request) => {
      const { pathname } = new URL(request.url)
      if (pathname.startsWith('/api/sessions')) {
        account = null

        return new Response(null, { status: 204 })
      }
      if (!account) return signInApi(request)
      if (request.method === 'PATCH') account = { language: 'ca' }

      return memberApi(account.language)(request)
    }
    renderApp({ path: '/login?lang=es', answer, storage })
    await screen.findByLabelText('Nombre de la empresa')
    const openMenu = async () => {
      if (!screen.queryByRole('menu'))
        await userEvent.click(screen.getByRole('button', { name: /ana@example\.com/ }))
    }
    await openMenu()
    await userEvent.click(await screen.findByRole('menuitemradio', { name: 'Català' }))
    await waitFor(() => expect(document.documentElement.lang).toBe('ca'))

    await openMenu()
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Tanca la sessió' }))

    expect(await inEnglish()).toBeTruthy()
  })

  it.each([
    { how: 'another email', path: '/login', state: { signInReturnTo: '/invite/a-link' } },
    { how: 'an error of Google', path: '/login?error=access.google_failed', state: {} },
  ])(
    'does not reach the sign-in on the way to an invitation, with $how',
    async ({ path, state }) => {
      const storage = memoryStorage()
      renderApp({ path: '/login?lang=es', answer: signInApi, storage })
      await inSpanish()
      cleanup()
      keepInvitation(storage, '/invite/a-link')

      renderApp({ path, state, answer: signInApi, storage })

      expect(await inEnglish()).toBeTruthy()
    },
  )

  it('does not reach the page of an invitation, which has its own rules', async () => {
    const storage = memoryStorage()
    renderApp({ path: '/login?lang=es', answer: signInApi, storage })
    await inSpanish()
    cleanup()

    renderApp({ path: '/invite/a-link', answer: signInApi, storage })

    await waitFor(() => expect(document.documentElement.lang).toBe('en'))
  })

  it('a browser that blocks the storage opens in its own language, with no failure', async () => {
    renderApp({
      path: '/login?lang=es',
      answer: signInApi,
      storage: memoryStorage({ failing: true }),
    })

    expect(await inEnglish()).toBeTruthy()
  })
})
