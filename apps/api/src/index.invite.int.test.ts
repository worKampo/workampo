import { exports } from 'cloudflare:workers'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { failWith, ORIGIN, sentryEvents, spySentry } from './index.test-support'

// Ticket 412: the address of an invitation, which is the way into a company.

const TOKEN = 'Abc-_123'.repeat(8)

afterEach(() => {
  vi.restoreAllMocks()
})

describe('@id:companies-412-8 the page of an invitation', () => {
  for (const [what, path] of [
    ['a complete link', `/invite/${TOKEN}`],
    ['a link cut short', '/invite/abc'],
  ] as const)
    it(`${what} answers with the app, and nobody else learns or keeps the address`, async () => {
      const response = await exports.default.fetch(`${ORIGIN}${path}`, { redirect: 'manual' })

      expect(response.status).toBe(200)
      expect(response.headers.get('Content-Type')).toContain('text/html')
      expect(response.headers.get('Referrer-Policy')).toBe('no-referrer')
      expect(response.headers.get('Cache-Control')).toBe('no-store')
      expect(response.headers.get('X-Robots-Tag')).toBe('noindex')
      expect(await response.text()).toContain('id="root"')
    })
})

describe('@id:companies-412-15 an error at the link of an invitation', () => {
  it('reaches error tracking without the link', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const envelopes = spySentry()

    const response = await failWith(`/invite/${TOKEN}`, { environment: 'prod' })

    expect(response.status).toBe(500)
    // The event of a page leaves once its answer is read, as a browser does.
    await response.text()
    await vi.waitFor(() => expect(sentryEvents(envelopes)).toHaveLength(1))
    expect(envelopes.join('\n')).toContain('/invite/[link]')
    expect(envelopes.join('\n')).not.toContain(TOKEN)
  })
})
