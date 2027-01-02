import { exports } from 'cloudflare:workers'
import { newIp } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { coreLimits } from '#module'
import { newSession, ORIGIN } from '../create-company/create-company.test-support'

// Ticket #827: what the form of a new company asks before it shows.

const read = (headers: Record<string, string> = {}) =>
  exports.default.fetch(`${ORIGIN}/api/companies/limit`, {
    headers: { 'CF-Connecting-IP': newIp(), ...headers },
  })

describe('the limit of the companies I own', () => {
  it('needs a session', async () => {
    expect((await read()).status).toBe(401)
  })

  it('is the one in the code while nobody changed it', async () => {
    const { token } = await newSession()

    const response = await read({ Cookie: `__Host-session=${token}` })

    expect(await response.json()).toEqual({
      used: 0,
      max: coreLimits['core.max-owned'].start,
      request: null,
    })
  })
})
