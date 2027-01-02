import { env, exports } from 'cloudflare:workers'
import { expectProblem, newIp } from '@workampo/server/testing/api-requests'
import { expect, it } from 'vitest'
import { coreLimits } from '#module'
import { changeLimitTo } from '../../../_shared/read-limit/read-limit.test-support'
import {
  newSession,
  newSlug,
  ORIGIN,
  post,
  valid,
} from '../../creation/create-company/create-company.test-support'
import { northwindWithPeople } from '../../members/_shared/northwind.test-support'
import { addMember, type Company, ownCompany } from '../../units/units.test-support'

// Ticket #360: who the owner may pass the company to, as the dialog of Configuración lists them.

const ask = ({ token, company }: { token?: string; company: Company }) =>
  exports.default.fetch(`${ORIGIN}/api/t/${company.slug}/owner-candidates`, {
    headers: {
      'CF-Connecting-IP': newIp(),
      ...(token && { Cookie: `__Host-session=${token}` }),
    },
  })

type Candidate = { userId: string; name: string | null; email: string; isFull: boolean }

const candidatesOf = async (asked: Parameters<typeof ask>[0]) => {
  const response = await ask(asked)
  expect(response.status).toBe(200)

  return (await response.json<{ items: Candidate[] }>()).items
}

const setStatus = (
  db: typeof env.DB_GLOBAL,
  { memberId, status }: { memberId: string; status: string },
) =>
  db
    .prepare(
      `UPDATE ${db === env.DB_GLOBAL ? 'core_user_membership' : 'core_member'} SET status = ? WHERE id = ?`,
    )
    .bind(status, memberId)
    .run()

it('@id:companies-360-2 lists the administrators of the whole company by name, and nobody else', async () => {
  const { company, owner, rosa } = await northwindWithPeople()
  const angel = await addMember(company, { name: 'Ángel', roles: [{ role: 'admin' }] })

  const items = await candidatesOf({ ...owner, company })

  expect(items).toEqual([
    { userId: angel.userId, name: 'Ángel', email: expect.stringContaining('@'), isFull: false },
    { userId: rosa.userId, name: 'Rosa', email: expect.stringContaining('@'), isFull: false },
  ])
})

it('@id:companies-827-6 says who owns as many companies as they may, each by their own limit', async () => {
  const { company, owner, rosa } = await northwindWithPeople()
  const angel = await addMember(company, { name: 'Ángel', roles: [{ role: 'admin' }] })
  await post(rosa.token, { body: { ...valid, slug: newSlug() } })
  await changeLimitTo(1, { key: coreLimits['core.max-owned'].key, userId: rosa.userId })

  const items = await candidatesOf({ ...owner, company })

  expect(items).toMatchObject([
    { userId: angel.userId, isFull: false },
    { userId: rosa.userId, isFull: true },
  ])
})

it('@id:companies-360-3 is empty when there is none', async () => {
  const { company, owner } = await ownCompany()

  expect(await candidatesOf({ ...owner, company })).toEqual([])
})

it('leaves out who is suspended or leaving, in either database', async () => {
  const { company, owner, rosa } = await northwindWithPeople()

  for (const db of [env.DB_GLOBAL, env.DB_SHARD_1])
    for (const status of ['suspended', 'leaving']) {
      await setStatus(db, { ...rosa, status })
      expect(await candidatesOf({ ...owner, company })).toEqual([])
      await setStatus(db, { ...rosa, status: 'active' })
    }
})

it('@id:companies-360-4 only the owner reads it', async () => {
  const { company, rosa, bea, marta } = await northwindWithPeople()
  const outsider = await newSession()

  for (const { token } of [rosa, bea, marta])
    await expectProblem(await ask({ token, company }), {
      status: 403,
      code: 'companies.forbidden',
    })
  await expectProblem(await ask({ ...outsider, company }), {
    status: 404,
    code: 'companies.not_found',
  })
  expect((await ask({ company })).status).toBe(401)
})
