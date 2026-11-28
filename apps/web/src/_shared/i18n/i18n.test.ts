// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
// jsdom keeps a __Host- cookie only on an https page; on http it drops it without a word.
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as i18nModule from './i18n'
import { fallbackLng, initI18n } from './i18n'

// Texts load through the real loader unless a test makes a language's load fail.
const texts = vi.hoisted(() => ({ failing: undefined as string | undefined }))
vi.mock('@workampo/i18n/load-namespace', async (original) => {
  const real = await original<typeof import('@workampo/i18n/load-namespace')>()
  return {
    loadNamespace: (request: { language: string; namespace: string }) =>
      request.language === texts.failing
        ? Promise.reject(new Error('offline'))
        : real.loadNamespace(request),
  }
})

// @ts-expect-error not implemented yet (#94)
const { browserLanguage, switchLanguage } = i18nModule

// Tests plant and clear the cookie by hand, as another tab or an old visit would have left it.
function setCookie(text: string) {
  // biome-ignore lint/suspicious/noDocumentCookie: the test writes the raw cookie on purpose.
  document.cookie = text
}

describe('initI18n', () => {
  it('@id:access-96-17 uses the browser language and sets it on the page', async () => {
    const i18n = await initI18n(['es-ES', 'en'])

    await i18n.loadNamespaces('access')

    expect(i18n.language).toBe('es')
    expect(document.documentElement.lang).toBe('es')
    expect(i18n.t('access:errors.invalid_code')).toBe(
      'El código no es válido o ha caducado. Puedes pedir otro.',
    )
  })

  it('loads only common at start, and the chain of the active language', async () => {
    const i18n = await initI18n(['ca'])

    expect(i18n.hasResourceBundle('ca', 'common')).toBe(true)
    expect(i18n.hasResourceBundle('ca', 'access')).toBe(false)
    expect(i18n.hasResourceBundle('es', 'common')).toBe(true)
  })

  it('falls back from Catalan to Spanish before English', () => {
    expect(fallbackLng).toEqual({ ca: ['es', 'en'], es: ['en'], default: ['en'] })
  })
})

describe('the language after start', () => {
  afterEach(() => {
    texts.failing = undefined
    setCookie('__Host-lang=; Secure; Path=/; Max-Age=0')
  })

  it.fails('@id:access-94-6 <html lang> follows every change of language', async () => {
    const i18n = await initI18n(['es-ES'])

    await i18n.changeLanguage('en')
    expect(document.documentElement.lang).toBe('en')
    await i18n.changeLanguage('ca')
    expect(document.documentElement.lang).toBe('ca')
  })

  it.fails('@id:access-94-2 starts in the language of a valid cookie and still knows the browser one', async () => {
    setCookie('__Host-lang=es; Secure; Path=/')

    const i18n = await initI18n(['en-US'])

    expect(i18n.language).toBe('es')
    expect(document.documentElement.lang).toBe('es')
    expect(browserLanguage()).toBe('en')
  })

  it.fails('@id:access-94-1 switchLanguage loads the texts of the language, then switches to it', async () => {
    const i18n = await initI18n(['en-US'])

    await switchLanguage('ca')

    expect(i18n.language).toBe('ca')
    expect(i18n.hasResourceBundle('ca', 'common')).toBe(true)
    expect(document.documentElement.lang).toBe('ca')
  })

  // i18next switches even when the load fails: the page would mix languages.
  it.fails('@id:access-94-1 switchLanguage to a language whose texts fail keeps the current one and throws', async () => {
    const i18n = await initI18n(['es-ES'])
    texts.failing = 'ca'

    await expect(switchLanguage('ca')).rejects.toThrow()

    expect(i18n.language).toBe('es')
    expect(document.documentElement.lang).toBe('es')
  })
})
