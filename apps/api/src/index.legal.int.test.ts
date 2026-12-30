import { env, exports } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { app } from './index'
import { ORIGIN } from './index.test-support'

// Ticket 672: the addresses of the legal texts that name no language. The language itself is chosen as the help's
// (index.help.int.test.ts).
const TITLES = {
  privacy: 'Política de privacidad',
  terms: 'Términos de uso',
  cookies: 'Política de cookies',
  notice: 'Aviso legal',
  dpa: 'Encargo del tratamiento',
  subprocessors: 'Subencargados',
}

const legal = (path: string, headers: Record<string, string> = {}) =>
  exports.default.fetch(`${ORIGIN}/legal/${path}`, { redirect: 'manual', headers })

describe('@id:public-site-672-1 the legal texts at their addresses', () => {
  for (const [key, title] of Object.entries(TITLES))
    it(`/legal/${key} is the text, in the language of the person`, async () => {
      const response = await legal(key, { 'Accept-Language': 'es-ES' })

      expect(response.status).toBe(200)
      expect(response.headers.get('Cache-Control')).toBe('private, no-cache')
      const html = await response.text()
      expect(html).toMatch(/<html[^>]*\slang="es"/)
      expect(html.match(/<h1[^>]*>([^<]*)/)?.[1]).toBe(title)
    })

  it('the language chosen before signing in comes before the browser’s', async () => {
    const response = await legal('terms', {
      'Accept-Language': 'es-ES',
      Cookie: '__Host-lang=ca',
    })

    expect(await response.text()).toMatch(/<html[^>]*\slang="ca"/)
  })

  it('with a slash at the end, it leads to the text', async () => {
    const response = await legal('terms/')

    expect(response.status).toBe(302)
    expect(response.headers.get('Location')).toBe('/legal/terms')
  })
})

describe('an address under /legal/ with no text', () => {
  for (const path of ['', 'nope', 'terms/nope', 'https://evil.example', '%zz'])
    it(`/legal/${path} answers 404`, async () => {
      const response = await legal(path)

      expect(response.status).toBe(404)
      expect(response.headers.get('Location')).toBeNull()
    })

  it('@id:public-site-672-4 a text that the build does not publish answers 404', async () => {
    // The tests' build has them all, so the real assets are asked for one that was never built.
    const ASSETS = {
      fetch: (request: Request) =>
        env.ASSETS.fetch(new Request(request.url.replace('/terms/', '/not-built/'), request)),
    }

    const response = await app.request(`${ORIGIN}/legal/terms`, {}, { ...env, ASSETS })

    expect(response.status).toBe(404)
  })
})
