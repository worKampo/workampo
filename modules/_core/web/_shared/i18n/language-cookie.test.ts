// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
// jsdom keeps a __Host- cookie only on an https page; on http it drops it without a word.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { deleteLanguageCookie, readLanguageCookie, writeLanguageCookie } from './language-cookie'

const NAME = '__Host-lang'

// Tests plant and clear the cookie by hand, as another tab or an old visit would have left it.
function setCookie(text: string) {
  // biome-ignore lint/suspicious/noDocumentCookie: the test writes the raw cookie on purpose.
  document.cookie = text
}

afterEach(() => {
  vi.restoreAllMocks()
  setCookie(`${NAME}=; Secure; Path=/; Max-Age=0`)
})

// The string last written to document.cookie, split into its name=value and its attributes.
function lastWrite(set: { mock: { lastCall?: [string] | undefined } }) {
  const [pair = '', ...attributes] = (set.mock.lastCall?.[0] ?? '').split(';').map((p) => p.trim())

  return { pair, attributes: attributes.map((attribute) => attribute.toLowerCase()) }
}

describe('writeLanguageCookie', () => {
  it('R5 writes __Host-lang for one year, Secure, Path=/, SameSite=Lax, with no Domain and no HttpOnly', () => {
    const set = vi.spyOn(document, 'cookie', 'set')

    writeLanguageCookie('ca')

    const { pair, attributes } = lastWrite(set)
    expect(pair).toBe(`${NAME}=ca`)
    expect(attributes).toEqual(
      expect.arrayContaining(['secure', 'path=/', 'samesite=lax', 'max-age=31536000']),
    )
    expect(attributes.some((attribute) => attribute.startsWith('domain'))).toBe(false)
    expect(attributes).not.toContain('httponly')
    expect(document.cookie).toContain(`${NAME}=ca`)
  })
})

describe('deleteLanguageCookie', () => {
  it('R5 expires the same cookie at once', () => {
    writeLanguageCookie('es')
    const set = vi.spyOn(document, 'cookie', 'set')

    deleteLanguageCookie()

    const { pair, attributes } = lastWrite(set)
    expect(pair.startsWith(`${NAME}=`)).toBe(true)
    expect(attributes).toEqual(expect.arrayContaining(['secure', 'path=/', 'max-age=0']))
    expect(document.cookie).not.toContain(NAME)
  })
})

describe('readLanguageCookie', () => {
  it('R6 reads a language of the list, among other cookies', () => {
    expect(readLanguageCookie(`${NAME}=es`)).toBe('es')
    expect(readLanguageCookie(`a=1; ${NAME}=ca; b=2`)).toBe('ca')
  })

  it('R6 any other value, or a cookie of another name, counts as absent', () => {
    for (const value of ['<script>', 'es;x', 'ES', '../../x', 'es%0D%0A', '', 'fr'])
      expect(readLanguageCookie(`${NAME}=${encodeURIComponent(value)}`), value).toBeUndefined()
    for (const cookies of ['', 'lang=es', `x${NAME}=es`, `${NAME}2=es`])
      expect(readLanguageCookie(cookies), cookies).toBeUndefined()
  })

  it('R6 reads the page cookies by default', () => {
    writeLanguageCookie('ca')

    expect(readLanguageCookie()).toBe('ca')
  })
})
