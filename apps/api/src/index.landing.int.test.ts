import { exports } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { ORIGIN } from './index.test-support'

// Ticket 435: worKampo's landing. `/` is shown in the browser's language; each language has its address.

const landing = (path: string, acceptLanguage?: string) =>
  exports.default.fetch(`${ORIGIN}${path}`, {
    redirect: 'manual',
    headers: acceptLanguage === undefined ? {} : { 'Accept-Language': acceptLanguage },
  })

// No redirect: a 200 with the page itself, declaring its language.
async function expectLandingIn(response: Response, language: string) {
  expect(response.status).toBe(200)
  expect(response.headers.get('Content-Type')).toContain('text/html')
  expect(await response.text()).toMatch(new RegExp(`<html[^>]*\\slang="${language}"`))
}

const varies = (response: Response) =>
  (response.headers.get('Vary') ?? '').split(',').map((name) => name.trim().toLowerCase())

describe('@id:public-site-435-1 the landing at / in the language of the browser', () => {
  for (const [header, language] of [
    ['es-ES,es;q=0.9,en;q=0.8', 'es'],
    ['ca', 'ca'],
    ['ca-ES,ca;q=0.9,es;q=0.8', 'ca'],
    // The first one we have, by weight, not by position.
    ['fr-FR, es;q=0.5, ca;q=0.8', 'ca'],
    ['fr-FR,de;q=0.9', 'en'],
    [undefined, 'en'],
    ['', 'en'],
    ['*', 'en'],
    ['../es, <script>es;q=abc', 'en'],
  ] as const)
    it.fails(`with Accept-Language ${JSON.stringify(header)} it is in ${language}`, async () => {
      const response = await landing('/', header)

      expect(varies(response)).toContain('accept-language')
      await expectLandingIn(response, language)
    })
})
