import { env, exports } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { newEmail } from '../../../_shared/testing/api-requests'
import { sessionToken, signIn } from '../../../access/access.test-support'

const ORIGIN = 'https://app.test'

const newSession = async () => sessionToken(await signIn({ email: newEmail() }))

function readAddress(token?: string) {
  return exports.default.fetch(`${ORIGIN}/api/companies/address`, {
    headers: token ? { Cookie: `__Host-session=${token}` } : {},
  })
}

// What the test environment's PUBLIC_BASE_URL gives in path mode: no scheme, no trailing slash.
const expectedBefore = () =>
  `${env.PUBLIC_BASE_URL.replace(/^[a-z]+:\/\//i, '').replace(/\/+$/, '')}/c/`

describe('GET /api/companies/address', () => {
  it('@id:companies-328-2 gives what goes before and after the slug of a company address', async () => {
    const response = await readAddress(await newSession())

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ before: expectedBefore(), after: '' })
  })

  it('@id:companies-328-2 without a session answers 401', async () => {
    const response = await readAddress()

    expect(response.status).toBe(401)
    expect(await response.json()).toMatchObject({ code: 'access.unauthenticated' })
  })
})
