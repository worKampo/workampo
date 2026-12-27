import { describe, expect, it } from 'vitest'
import { withoutLinks } from './without-links'

describe('withoutLinks', () => {
  it('takes the link out of every text, however deep and written', () => {
    expect(
      withoutLinks({
        transaction: 'GET /invite/Abc-_123',
        request: { url: 'https://app.test/invite/Abc-_123?x=1' },
        breadcrumbs: [{ data: { to: '/login?returnTo=%2Finvite%2FAbc-_123&error=x' } }],
      }),
    ).toEqual({
      transaction: 'GET /invite/[link]',
      request: { url: 'https://app.test/invite/[link]?x=1' },
      breadcrumbs: [{ data: { to: '/login?returnTo=%2Finvite%2F[link]&error=x' } }],
    })
  })

  it('leaves the rest as it is', () => {
    const event = { url: '/api/invitations/open', line: 7, inApp: true, extra: null, tags: ['a'] }

    expect(withoutLinks(event)).toEqual(event)
  })
})
