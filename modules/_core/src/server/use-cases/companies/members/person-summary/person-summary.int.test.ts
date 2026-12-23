import { env, exports } from 'cloudflare:workers'
import { expectProblem, newIp } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { newSession, ORIGIN } from '../../creation/create-company/create-company.test-support'
import { leave } from '../../history/history.people.test-support'
import { northwind } from '../../history/history.test-support'
import { addMember, type Company } from '../../units/units.test-support'

// Ticket #596: `GET /api/t/:slug/people/:userId`, what a person's summary card says.

const ask = ({ token, company }: { token: string; company: Company }, userId: string) =>
  exports.default.fetch(`${ORIGIN}/api/t/${company.slug}/people/${userId}`, {
    headers: { 'CF-Connecting-IP': newIp(), Cookie: `__Host-session=${token}`, Origin: ORIGIN },
  })

const setStatus = (company: Company, { userId, status }: { userId: string; status: string }) =>
  env.DB_SHARD_1.prepare('UPDATE core_members SET status = ? WHERE user_id = ? AND tenant_id = ?')
    .bind(status, userId, company.id)
    .run()

async function memberEmail(company: Company, userId: string) {
  const row = await env.DB_SHARD_1.prepare(
    'SELECT email FROM core_members WHERE user_id = ? AND tenant_id = ?',
  )
    .bind(userId, company.id)
    .first<{ email: string }>()

  return row?.email
}

describe('the summary of a person', () => {
  it('@id:companies-596-6 says their name, email, status and roles, the whole company first', async () => {
    const { company, tree, owner } = await northwind()
    const aisha = await addMember(company, {
      name: 'Aisha Bello',
      roles: [
        { role: 'admin', unitId: tree.sedeNorte.id },
        { role: 'member', unitId: tree.finanzas.id },
        { role: 'viewer' },
      ],
    })

    const response = await ask({ token: owner.token, company }, aisha.userId)

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      userId: aisha.userId,
      name: 'Aisha Bello',
      email: await memberEmail(company, aisha.userId),
      status: 'active',
      roles: [
        { roleKey: 'viewer', unit: { id: company.id, name: company.name, isRoot: true } },
        { roleKey: 'member', unit: { id: tree.finanzas.id, name: 'Finanzas', isRoot: false } },
        { roleKey: 'admin', unit: { id: tree.sedeNorte.id, name: 'Sede Norte', isRoot: false } },
      ],
    })
  })

  it('someone suspended is still in the company, and an access on a unit turned off does not count', async () => {
    const { company, tree, owner } = await northwind()
    const { userId } = await addMember(company, {
      roles: [{ role: 'viewer' }, { role: 'member', unitId: tree.finanzas.id }],
    })
    await setStatus(company, { userId, status: 'suspended' })
    await env.DB_SHARD_1.prepare('UPDATE core_units SET is_active = 0 WHERE id = ?')
      .bind(tree.finanzas.id)
      .run()

    const summary = await (await ask({ token: owner.token, company }, userId)).json<{
      status: string
      roles: { roleKey: string }[]
    }>()

    expect(summary.status).toBe('suspended')
    expect(summary.roles.map((role) => role.roleKey)).toEqual(['viewer'])
  })

  it('@id:companies-596-8 someone of another company, who left or is leaving is the 404 of nobody', async () => {
    const { company, owner } = await northwind()
    const other = await northwind()
    const pablo = await addMember(company, { name: 'Pablo Ruiz', roles: [{ role: 'viewer' }] })
    const leaving = await addMember(company, { roles: [{ role: 'viewer' }] })
    await leave(company, pablo)
    await setStatus(company, { userId: leaving.userId, status: 'leaving' })

    for (const userId of [other.luis.userId, pablo.userId, leaving.userId, crypto.randomUUID()])
      await expectProblem(await ask({ token: owner.token, company }, userId), {
        status: 404,
        code: 'companies.not_found',
      })
  })

  it('@id:companies-596-8 who does not see the people of the whole company gets 403, whoever they ask for', async () => {
    const { company, tree, luis } = await northwind()
    const askers = [
      await addMember(company, { roles: [{ role: 'member' }] }),
      await addMember(company, { roles: [{ role: 'viewer' }] }),
      await addMember(company, { roles: [{ role: 'admin', unitId: tree.sedeNorte.id }] }),
    ]

    for (const { token } of askers)
      for (const userId of [luis.userId, crypto.randomUUID()])
        await expectProblem(await ask({ token, company }, userId), {
          status: 403,
          code: 'companies.forbidden',
        })
    await expectProblem(await ask({ token: (await newSession()).token, company }, luis.userId), {
      status: 404,
      code: 'companies.not_found',
    })
  })
})
