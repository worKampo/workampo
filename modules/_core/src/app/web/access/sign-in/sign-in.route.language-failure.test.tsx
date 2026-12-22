// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
// jsdom keeps a __Host- cookie only on an https page; on http it drops it without a word.
import { cleanup, configure, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { initI18n } from '../../_shared/i18n/i18n'
import { renderApp } from '../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../_shared/testing/_shared/warm-app'
import {
  checkedOptions,
  expectLanguageToast,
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

  describe('with the texts failing to load, on a page in Spanish', () => {
    beforeEach(async () => {
      await initI18n(['es-ES'])
    })

    it('@id:access-94-1 the previous language stays checked, no cookie is written and the error toast shows with «Reintentar»', async () => {
      texts.gate = (language) =>
        language === 'ca' ? Promise.reject(new Error('offline')) : undefined
      renderApp({ path: '/login', answer: signInApi })
      await languageGroup('Idioma')

      await userEvent.click(optionOf('Català'))

      await expectLanguageToast()
      expect(checkedOptions()).toEqual(['Español'])
      expect(optionOf('Català').getAttribute('aria-busy')).not.toBe('true')
      expect(screen.getByRole('button', { name: 'Continuar' })).toBeTruthy()
      expect(document.cookie).not.toContain(LANGUAGE_COOKIE)
    })

    it('@id:access-94-1 «Reintentar» asks for the same language again', async () => {
      let calls = 0
      texts.gate = (language) =>
        language === 'ca' && calls++ === 0 ? Promise.reject(new Error('offline')) : undefined
      renderApp({ path: '/login', answer: signInApi })
      await languageGroup('Idioma')
      await userEvent.click(optionOf('Català'))
      const toast = await expectLanguageToast()

      await userEvent.click(within(toast).getByRole('button', { name: 'Reintentar', hidden: true }))

      expect(await screen.findByRole('button', { name: 'Continua' })).toBeTruthy()
      expect(checkedOptions()).toEqual(['Català'])
      expect(document.cookie).toContain(`${LANGUAGE_COOKIE}=ca`)
    })

    it('@id:access-94-1 on the code screen the same failure shows the toast and keeps the typed code', async () => {
      texts.gate = (language) =>
        language === 'ca' ? Promise.reject(new Error('offline')) : undefined
      renderApp({ path: '/login', answer: signInApi })
      await userEvent.type(await screen.findByRole('textbox'), 'ana@example.com')
      await userEvent.click(screen.getByRole('button', { name: 'Continuar' }))
      await screen.findByRole('button', { name: 'Reenviar código' })
      await userEvent.type(screen.getByRole('textbox'), '4242')
      await languageGroup('Idioma')

      await userEvent.click(optionOf('Català'))

      await expectLanguageToast()
      expect(checkedOptions()).toEqual(['Español'])
      expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('4242')
      expect(screen.getByRole('button', { name: 'Reenviar código' })).toBeTruthy()
      expect(document.cookie).not.toContain(LANGUAGE_COOKIE)
    })
  })
})
