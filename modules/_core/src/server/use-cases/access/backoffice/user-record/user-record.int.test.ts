import { env } from 'cloudflare:workers'
import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import type { StaffRole } from '#domain/access/staff'
import { sessionRepo } from '../../_repo/session.d1.repo'
import { signInAttemptRepo } from '../../_repo/sign-in-attempt.d1.repo'
import { bo, staffInside } from '../../staff.test-support'
import { addCompany, addUser } from '../_shared/all-users/all-users.test-support'
import type { userRecord } from './user-record.logic'

type UserRecord = Awaited<ReturnType<typeof userRecord>>

// Tickets #342 and #849: the record of an account in the backoffice, from DB_GLOBAL alone.

describe('the record of an account', () => {
  it.each<StaffRole>(['owner', 'admin', 'support'])(
    '@id:access-342-2 the %s sees its data and its companies by name, each with its role',
    async (role) => {
      const sol = await addCompany('Sol Bakery', `S${crypto.randomUUID()}`)
      const abaco = await addCompany('Ábaco')
      const left = await addCompany('Antigua')
      const { id, email } = await addUser({
        name: 'Lucía',
        language: 'ca',
        companies: [
          { company: sol, role: 'owner' },
          { company: abaco, role: null, status: 'suspended' },
          { company: left, status: 'leaving' },
        ],
      })
      const { cookie } = await staffInside(role)

      const response = await bo(`/users/${id}`, { cookie })

      expect(response.status).toBe(200)
      expect(await response.json()).toEqual({
        id,
        altKey: null,
        name: 'Lucía',
        email,
        language: 'ca',
        createdAt: '2026-10-28T10:00:00.000Z',
        companies: [
          { id: abaco, altKey: null, name: 'Ábaco', roleKey: null, isSuspended: true },
          {
            id: sol,
            altKey: expect.any(String),
            name: 'Sol Bakery',
            roleKey: 'owner',
            isSuspended: false,
          },
        ],
        attempts: [],
        sessions: [],
      })
    },
  )

  it('@id:access-849-1 brings its attempts, the last first, each with how it ended', async () => {
    const { id } = await addUser({ name: 'Ana' })
    const { id: other } = await addUser({ name: 'Pablo' })
    const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()
    const attempts = signInAttemptRepo(env)
    const origin = { browser: 'Chrome', os: 'Windows', city: 'Madrid' }
    const nowhere = { browser: null, os: null, city: null }
    const row = { userId: id, method: 'code', status: 'pending', ...origin } as const
    await attempts.create({ ...row, id: `${id}-1`, createdAt: ago(60) })
    await attempts.create({ ...row, id: `${id}-2`, createdAt: ago(50), status: 'failed' })
    await attempts.create({
      ...row,
      ...nowhere,
      id: `${id}-3`,
      createdAt: ago(40),
      method: 'google',
      status: 'entered',
    })
    await attempts.create({ ...row, id: `${id}-4`, createdAt: ago(1) })
    await attempts.create({ ...row, id: `${id}-5`, createdAt: ago(1), userId: other })
    const { cookie } = await staffInside('support')

    const record = await (await bo(`/users/${id}`, { cookie })).json<UserRecord>()

    const createdAt = expect.any(String)
    expect(record.attempts).toEqual([
      { id: `${id}-4`, method: 'code', result: 'pending', ...origin, createdAt },
      { id: `${id}-3`, method: 'google', result: 'entered', ...nowhere, createdAt },
      { id: `${id}-2`, method: 'code', result: 'failed', ...origin, createdAt },
      { id: `${id}-1`, method: 'code', result: 'expired', ...origin, createdAt },
    ])
  })

  it('@id:access-849-5 brings only the sessions still open, without what opens them', async () => {
    const { id } = await addUser({ name: 'Ana' })
    const sessions = sessionRepo(env)
    const row = { userId: id, createdAt: '2026-12-09T10:00:00.000Z', revokedAt: null }
    const later = '2099-01-01T00:00:00.000Z'
    await sessions.create({ ...row, id: `${id}-open`, tokenHash: `${id}-1`, expiresAt: later })
    await sessions.create({
      ...row,
      id: `${id}-closed`,
      tokenHash: `${id}-2`,
      expiresAt: later,
      revokedAt: '2026-12-10T10:00:00.000Z',
    })
    await sessions.create({
      ...row,
      id: `${id}-over`,
      tokenHash: `${id}-3`,
      expiresAt: '2026-12-11T10:00:00.000Z',
    })
    const { cookie } = await staffInside('support')

    const record = await (await bo(`/users/${id}`, { cookie })).json<UserRecord>()

    expect(record.sessions).toEqual([
      { id: `${id}-open`, browser: null, os: null, city: null, createdAt: row.createdAt },
    ])
  })

  it('is the same by its code, and its email finds nothing', async () => {
    const altKey = `U${crypto.randomUUID()}`
    const { id, email } = await addUser({ name: 'Ana', altKey })
    const { cookie } = await staffInside('support')

    const byCode = await (await bo(`/users/${altKey}`, { cookie })).json<{ id: string }>()

    expect(byCode.id).toBe(id)
    for (const unknown of [encodeURIComponent(email), crypto.randomUUID()])
      await expectProblem(await bo(`/users/${unknown}`, { cookie }), {
        status: 404,
        code: 'api.not_found',
      })
  })
})
