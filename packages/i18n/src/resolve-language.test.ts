import { describe, expect, it } from 'vitest'
import { LANGUAGES } from './index'
import * as resolve from './resolve-language'
import { fallbackLanguages, resolveLanguage } from './resolve-language'

describe('@id:access-96-17 resolveLanguage', () => {
  it('a browser that asks for Spanish gets Spanish', () => {
    expect(resolveLanguage(['es-ES', 'en'])).toBe('es')
    expect(resolveLanguage(['es'])).toBe('es')
  })

  it('a browser that asks for Catalan gets Catalan', () => {
    expect(resolveLanguage(['ca'])).toBe('ca')
    expect(resolveLanguage(['ca-ES'])).toBe('ca')
  })

  it('takes the first supported language of the list', () => {
    expect(resolveLanguage(['fr-FR', 'ca', 'es'])).toBe('ca')
    expect(resolveLanguage(['de', 'en-GB', 'es'])).toBe('en')
  })

  it('falls back to English', () => {
    expect(resolveLanguage(['fr', 'de'])).toBe('en')
    expect(resolveLanguage([])).toBe('en')
    expect(resolveLanguage('')).toBe('en')
    expect(resolveLanguage(undefined)).toBe('en')
  })

  it('reads an Accept-Language header by its weights', () => {
    expect(resolveLanguage('fr-FR,fr;q=0.9,es;q=0.8,en;q=0.7')).toBe('es')
    expect(resolveLanguage('en;q=0.5, ca-ES')).toBe('ca')
    expect(resolveLanguage('*')).toBe('en')
  })
})

describe('resolveLanguage with hostile preferences', () => {
  it('drops a weight that is not a number or not above zero', () => {
    expect(resolveLanguage('es;q=abc')).toBe('en')
    expect(resolveLanguage('es;q=-1')).toBe('en')
    expect(resolveLanguage('es;q=0, ca;q=0.1')).toBe('ca')
  })

  it('returns a supported language for a weight far above 1', () => {
    expect(LANGUAGES).toContain(resolveLanguage('en;q=0.5, es;q=1e9'))
  })

  it('never takes a path or a made-up tag for a language', () => {
    expect(resolveLanguage('../es')).toBe('en')
    expect(resolveLanguage(['../es', '<script>es'])).toBe('en')
  })

  it('returns a supported language for 4000 entries without throwing', () => {
    const header = Array.from({ length: 4000 }, (_, i) => `x${i};q=0.${i % 10}`).join(',')

    expect(LANGUAGES).toContain(resolveLanguage(header))
    expect(LANGUAGES).toContain(resolveLanguage(header.split(',')))
  })
})

describe('isLanguage', () => {
  // The one check of a stored language, such as the cookie's.
  it.fails('accepts only a code of LANGUAGES, exactly', () => {
    // @ts-expect-error not implemented yet (#94)
    const { isLanguage } = resolve

    for (const code of LANGUAGES) expect(isLanguage(code)).toBe(true)
    for (const value of ['ES', 'es-ES', 'fr', '', '<script>', '../es', 'es;x', 'es\r\n'])
      expect(isLanguage(value)).toBe(false)
  })
})

describe('fallbackLanguages', () => {
  it('Catalan falls back to Spanish before English', () => {
    expect(fallbackLanguages('ca')).toEqual(['es', 'en'])
  })

  it('Spanish falls back to English and English to nothing', () => {
    expect(fallbackLanguages('es')).toEqual(['en'])
    expect(fallbackLanguages('en')).toEqual([])
  })
})
